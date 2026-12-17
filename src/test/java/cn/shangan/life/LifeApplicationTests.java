package cn.shangan.life;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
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

    @Test void planUsesOptimisticLocking() throws Exception {
        mvc.perform(get("/api/plan")).andExpect(jsonPath("$.rev").value(0));
        mvc.perform(post("/api/plan").contentType("application/json").content(PLAN)).andExpect(status().isForbidden());
        mvc.perform(post("/api/plan").header("x-plan","1").contentType("application/json").content("{}"))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/api/plan").header("x-plan","1").contentType("application/json").content(PLAN))
                .andExpect(status().isOk()).andExpect(jsonPath("$.rev").value(1));
        mvc.perform(post("/api/plan").header("x-plan","1").contentType("application/json").content(PLAN))
                .andExpect(status().isConflict());
        mvc.perform(get("/api/plan")).andExpect(jsonPath("$.data.tasks[0].title").value("练习"));
    }

    @Test void recruitmentRejectsInvalidRequestsAndMergesByKey() throws Exception {
        mvc.perform(post("/api/recruitment").header("x-recruitment","1").header("Origin","https://example.org")
                .contentType("application/json").content(JOB)).andExpect(status().isForbidden());
        mvc.perform(post("/api/recruitment").header("x-recruitment","1").contentType("application/json")
                .content(JOB.replace("https://","javascript:"))).andExpect(status().isBadRequest());
        int initial=json.readTree(mvc.perform(get("/api/recruitment")).andReturn().getResponse()
                .getContentAsByteArray()).path("jobs").size();
        for(int i=0;i<2;i++) mvc.perform(post("/api/recruitment").header("x-recruitment","1")
                .contentType("application/json").content(JOB))
                .andExpect(status().isOk()).andExpect(jsonPath("$.active").value(initial+1));
        mvc.perform(get("/api/plan")).andExpect(jsonPath("$.rev").value(0));
    }

    @Test void hidesClosedPostsAndStaleUndatedListings() throws Exception {
        var deadline = LocalDateTime.parse("2026-12-31T17:00");
        var job = json.readTree("{\"end\":\"2026-12-31\",\"until\":\"17:00\"}");
        assertTrue(RecruitmentService.active(job,deadline));
        assertFalse(RecruitmentService.active(job,deadline.plusMinutes(1)));
        assertFalse(RecruitmentService.active(json.readTree("{\"checked\":\"2026-12-20\"}"),deadline));
    }
}
