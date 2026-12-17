package cn.shangan.life;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {"spring.datasource.url=jdbc:h2:mem:life_tests", "life.recruitment.token="})
@AutoConfigureMockMvc
@Transactional
class LifeApplicationTests {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate db;
    @Autowired com.fasterxml.jackson.databind.ObjectMapper json;
    private static final String PLAN = """
        {"rev":0,"data":{"prefs":{"year":2000},"tasks":[{"title":"练习"}],"logs":[],"removed":[],"jobs":[]}}
        """;
    private static final String JOB = """
        {"summary":"测试","jobs":[{"kind":"省考","unit":"示例单位","year":"2099","city":"北京",
        "title":"示例岗位","url":"https://example.org/test","note":"测试记录","end":"2099-05-02"}]}
        """;

    @Test void staticFiles() throws Exception {
        for (String path : new String[]{"/index.html","/life.js","/life.css","/favicon.svg","/ridge.svg"})
            mvc.perform(get(path)).andExpect(status().isOk());
    }

    private MockHttpSession signIn(String action,String name,String password,int code) throws Exception {
        return (MockHttpSession) mvc.perform(post("/api/auth/"+action).header("X-Life","1")
                .contentType("application/json").content(json.writeValueAsBytes(java.util.Map.of(
                        "username",name,"password",password,"admin",true))))
                .andExpect(status().is(code)).andReturn().getRequest().getSession(false);
    }

    private MockHttpServletRequestBuilder write(String url, MockHttpSession session) {
        return post(url).session(session).header("X-Life",session.getAttribute("csrf")).contentType("application/json");
    }

    @Test void usersAreIsolatedAndStaleWritesAreRejected() throws Exception {
        mvc.perform(get("/api/plan")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/recruitment")).andExpect(status().isUnauthorized());
        var alice=signIn("register","Alice","study!1234",201);
        var bob=signIn("register","小明","study!5678",201);
        signIn("register","ALICE","study!1234",409);
        signIn("register","admin","study!1234",409);
        signIn("login","Alice","wrong",401);
        mvc.perform(get("/api/auth/me").session(alice)).andExpect(jsonPath("$.admin").value(false));
        mvc.perform(write("/api/plan",alice).header("x-plan","1").content(PLAN))
                .andExpect(status().isOk()).andExpect(jsonPath("$.rev").value(1));
        mvc.perform(write("/api/plan",alice).header("x-plan","1").content(PLAN)).andExpect(status().isConflict());
        mvc.perform(get("/api/plan?userId=1").session(bob)).andExpect(jsonPath("$.rev").value(0))
                .andExpect(jsonPath("$.data").doesNotExist());
        mvc.perform(post("/api/plan").session(bob).header("X-Life",alice.getAttribute("csrf"))
                .header("x-plan","1").contentType("application/json").content(PLAN)).andExpect(status().isForbidden());
        mvc.perform(write("/api/plan",bob).header("x-plan","1").content(PLAN.replace("练习","阅读")))
                .andExpect(status().isOk());
        mvc.perform(write("/api/recruitment",bob).header("x-recruitment","1").content(JOB)).andExpect(status().isForbidden());
        mvc.perform(write("/api/auth/logout",alice)).andExpect(status().isNoContent());
        var again=signIn("login","alice","study!1234",200);
        mvc.perform(get("/api/plan").session(again)).andExpect(jsonPath("$.data.tasks[0].title").value("练习"));
        mvc.perform(get("/api/plan").session(bob)).andExpect(jsonPath("$.data.tasks[0].title").value("阅读"));
    }

    @Test void administratorKeepsLegacyPlanAndMustRotateCredentials() throws Exception {
        db.update("DELETE FROM life_account WHERE id=1");
        db.update("INSERT INTO life_account(id,username,password_hash,is_admin,change_required) VALUES(1,'admin',?,TRUE,TRUE)",
                Passwords.hash("tempTestPass"));
        db.update("UPDATE study_plan SET revision=7,payload=? WHERE id=1",json.readTree(PLAN).get("data").toString());
        var first=signIn("login","admin","tempTestPass",200);
        var second=signIn("login","admin","tempTestPass",200);
        mvc.perform(get("/api/plan").session(first)).andExpect(status().isForbidden());
        var updated=(MockHttpSession)mvc.perform(write("/api/auth/password",first)
                .content("{\"currentPassword\":\"tempTestPass\",\"newPassword\":\"Changed123!\"}"))
                .andExpect(jsonPath("$.changeRequired").value(false)).andReturn().getRequest().getSession(false);
        mvc.perform(get("/api/plan").session(second)).andExpect(status().isUnauthorized());
        signIn("login","admin","tempTestPass",401);
        mvc.perform(get("/api/plan").session(updated)).andExpect(jsonPath("$.rev").value(7))
                .andExpect(jsonPath("$.data.tasks[0].title").value("练习"));
        mvc.perform(write("/api/recruitment",updated).header("x-recruitment","1").content(JOB)).andExpect(status().isOk());
    }

    @Test void hidesClosedPostsAndStaleUndatedListings() throws Exception {
        var deadline = LocalDateTime.parse("2026-12-31T17:00");
        var job = json.readTree("{\"end\":\"2026-12-31\",\"until\":\"17:00\"}");
        assertTrue(RecruitmentService.active(job,deadline));
        assertFalse(RecruitmentService.active(job,deadline.plusMinutes(1)));
        assertFalse(RecruitmentService.active(json.readTree("{\"checked\":\"2026-12-20\"}"),deadline));
    }
}
