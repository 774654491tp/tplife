package cn.shangan.life;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;

import static org.springframework.http.HttpStatus.*;

@RestController
@RequestMapping("/api/plan")
public class PlanController {
    private final JdbcTemplate db;
    private final ObjectMapper json;

    public PlanController(JdbcTemplate db, ObjectMapper json) {
        this.db = db;
        this.json = json;
    }

    @GetMapping
    public ResponseEntity<ObjectNode> read(@RequestAttribute("account") Account account) throws JsonProcessingException {
        var row = db.queryForObject("SELECT revision, payload FROM study_plan WHERE id=?",
                (rs, i) -> new Snapshot(rs.getLong(1), rs.getString(2)), account.id());
        ObjectNode result = json.createObjectNode().put("rev", row.revision());
        if (row.payload() != null) {
            result.set("data", json.readTree(row.payload()));
        }
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(result);
    }

    @PostMapping(consumes = "application/json")
    public Map<String, Long> write(@RequestAttribute("account") Account account,
                                   @RequestHeader(value = "x-plan", defaultValue = "") String marker,
                                   @RequestBody JsonNode request) {
        if (!"1".equals(marker)) throw new ResponseStatusException(FORBIDDEN);
        JsonNode rev = request.path("rev");
        JsonNode data = request.path("data");
        if (!rev.isIntegralNumber() || !rev.canConvertToLong() || rev.longValue() < 0
                || !data.path("prefs").isObject()) throw new ResponseStatusException(BAD_REQUEST);
        for (String field : List.of("tasks", "logs", "jobs", "removed")) {
            JsonNode entries = data.path(field);
            if (!entries.isArray()) throw new ResponseStatusException(BAD_REQUEST);
            for (JsonNode entry : entries) {
                if ("removed".equals(field) ? !entry.isTextual() : !entry.isObject())
                    throw new ResponseStatusException(BAD_REQUEST);
            }
        }
        String payload = data.toString();
        if (payload.getBytes(StandardCharsets.UTF_8).length > 1_600_000)
            throw new ResponseStatusException(PAYLOAD_TOO_LARGE);
        // Compare and increment inside the same statement, including the first save.
        int changed = db.update("UPDATE study_plan SET revision=revision+1, payload=? WHERE id=? AND revision=?",
                payload, account.id(), rev.longValue());
        if (changed == 0) throw new ResponseStatusException(CONFLICT);
        return Map.of("rev", rev.longValue() + 1);
    }

    private record Snapshot(long revision, String payload) {}
}
