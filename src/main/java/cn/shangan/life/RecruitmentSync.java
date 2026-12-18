package cn.shangan.life;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.net.URI;
import java.net.http.*;
import java.time.Duration;

@Component
public class RecruitmentSync {
    private static final Logger log = LoggerFactory.getLogger(RecruitmentSync.class);
    private static final URI SOURCE = URI.create(
            "https://shangan-study-27-cc81.pebblydugong64.chatgpt.site/api/recruitment");
    private final RecruitmentService service;
    private final ObjectMapper mapper;
    private final String token;

    public RecruitmentSync(RecruitmentService service, ObjectMapper mapper,
                           @Value("${life.recruitment.token:}") String token) {
        this.service = service;
        this.mapper = mapper;
        this.token = token;
    }

    // Fetch once after startup to catch up when the computer was off at the scheduled time.
    @Scheduled(initialDelay = 2000)
    @Scheduled(cron = "${life.recruitment.cron}", zone = "Asia/Shanghai")
    public void sync() {
        if (token.isBlank()) return;
        try {
            HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10))
                    .followRedirects(HttpClient.Redirect.NEVER).build();
            HttpRequest request = HttpRequest.newBuilder(SOURCE).timeout(Duration.ofSeconds(25))
                    .header("OAI-Sites-Authorization", "Bearer " + token).GET().build();
            var response = client.send(request, HttpResponse.BodyHandlers.ofByteArray());
            if (response.statusCode() != 200) {
                log.warn("Recruitment sync returned HTTP {}. Keeping local data.", response.statusCode());
                return;
            }
            var result = service.save(mapper.readTree(response.body()), true);
            log.info("Synced {} jobs", result.path("jobs").size());
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        } catch (IOException | RuntimeException e) {
            log.warn("Recruitment sync failed ({}). Keeping local data.", e.getClass().getSimpleName());
        }
    }
}
