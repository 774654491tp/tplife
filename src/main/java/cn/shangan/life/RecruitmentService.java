package cn.shangan.life;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.net.URI;
import java.text.Normalizer;
import java.time.*;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;

@Service
public class RecruitmentService {
    private static final ZoneId BEIJING = ZoneId.of("Asia/Shanghai");
    private static final Set<String> TYPES = Set.of("国考", "省考", "事业单位", "央企", "地方国企");
    private final JdbcTemplate db;
    private final ObjectMapper mapper;
    private final ObjectNode seed;

    public RecruitmentService(JdbcTemplate db, ObjectMapper mapper,
                              @Value("classpath:recruitment-seed.json") Resource resource) throws IOException {
        this.db = db;
        this.mapper = mapper;
        try (var stream = resource.getInputStream()) {
            seed = mapper.readValue(stream, ObjectNode.class);
        }
    }

    public synchronized ObjectNode current() throws IOException {
        var rows = db.query("SELECT payload FROM job_feed WHERE id=1", (rs, i) -> rs.getString(1));
        ObjectNode feed = rows.isEmpty() ? seed.deepCopy() : mapper.readValue(rows.get(0), ObjectNode.class);
        LocalDateTime now = now();
        var jobs = feed.withArray("jobs");
        for (int i = jobs.size() - 1; i >= 0; i--) {
            if (!active(jobs.get(i), now)) jobs.remove(i);
        }
        return feed;
    }

    private static LocalDateTime now() {
        return LocalDateTime.now(BEIJING).truncatedTo(ChronoUnit.MINUTES);
    }

    static boolean active(JsonNode job, LocalDateTime now) {
        String end = job.path("end").asText("");
        if (end.isEmpty()) {
            return !LocalDate.parse(job.path("checked").asText()).isBefore(now.toLocalDate().minusDays(7));
        }
        String until = job.path("until").asText("23:59");
        return !LocalDateTime.of(LocalDate.parse(end), LocalTime.parse(until)).isBefore(now);
    }

    // Same identity rule as keyOf() in app/recruitment.mjs.
    private String key(JsonNode job) {
        var parts = mapper.createArrayNode().add(job.get("kind")).add(job.get("year")).add(job.get("unit"));
        if (job.path("code").asText("").isBlank()) parts.addArray().add(job.get("title")).add(job.get("city"));
        else parts.add(job.get("code"));
        return Normalizer.normalize(parts.toString(), Normalizer.Form.NFKC).replaceAll("(?U)\\s", "");
    }

    private static void require(boolean valid) {
        if (!valid) throw new IllegalArgumentException("Invalid recruitment feed");
    }

    private static void validate(JsonNode job) {
        for (String field : Set.of("unit", "title", "year", "city", "kind", "url", "note")) {
            require(job.path(field).isTextual() && !job.path(field).asText().isBlank());
        }
        require(TYPES.contains(job.get("kind").asText()) && job.get("year").asText().matches("20[0-9]{2}"));
        URI uri = URI.create(job.get("url").asText());
        require(uri.getHost() != null && ("https".equalsIgnoreCase(uri.getScheme()) || "http".equalsIgnoreCase(uri.getScheme())));
        if (job.has("count")) require(job.get("count").isInt() && job.get("count").asInt() > 0);
        for (String field : Set.of("start", "end", "from", "to", "checked")) {
            if (!job.path(field).asText("").isEmpty()) LocalDate.parse(job.get(field).asText());
        }
        if (job.has("until")) {
            require(!job.path("end").asText("").isBlank());
            LocalTime.parse(job.get("until").asText());
        }
        for (JsonNode value : job) require(value.isValueNode());
    }

    /** A cloud snapshot is complete. Local submissions are incremental, with explicit removals. */
    public synchronized ObjectNode save(JsonNode input, boolean snapshot) throws IOException {
        require(input.path("summary").isTextual() && input.path("jobs").isArray());
        require(!input.has("closed") || input.get("closed").isArray());
        LocalDateTime now = now();
        Map<String, JsonNode> jobs = new LinkedHashMap<>();
        if (!snapshot) {
            for (JsonNode existing : current().path("jobs")) jobs.put(key(existing), existing);
        }
        try {
            for (JsonNode item : input.path("jobs")) {
                validate(item);
                ObjectNode job = item.deepCopy();
                if (!snapshot) job.put("checked", now.toLocalDate().toString());
                String id = key(job);
                if (active(job, now)) jobs.put(id, job.put("key", id));
                else require(snapshot);
            }
            for (JsonNode closed : input.path("closed")) jobs.remove(closed.asText());
            if (snapshot) LocalDateTime.parse(input.path("updated").asText());
        } catch (DateTimeParseException e) {
            throw new IllegalArgumentException("Invalid date", e);
        }
        ObjectNode result = mapper.createObjectNode();
        result.put("updated", snapshot ? input.get("updated").asText() : now.toString());
        result.put("summary", input.get("summary").asText());
        result.putArray("jobs").addAll(jobs.values());
        db.update("MERGE INTO job_feed(id, payload) KEY(id) VALUES (1, ?)", result.toString());
        return result;
    }
}
