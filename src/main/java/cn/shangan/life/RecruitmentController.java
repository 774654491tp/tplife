package cn.shangan.life;

import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.util.Map;

import static org.springframework.http.HttpStatus.*;

@RestController
@RequestMapping("/api/recruitment")
public class RecruitmentController {
    private final RecruitmentService service;

    public RecruitmentController(RecruitmentService service) {
        this.service = service;
    }

    @GetMapping
    public ResponseEntity<JsonNode> read() throws IOException {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(service.current());
    }

    @PostMapping(consumes = "application/json")
    public Map<String, Object> update(@RequestHeader(value = "x-recruitment", defaultValue = "") String marker,
                                      @RequestHeader(value = "Origin", required = false) String origin,
                                      @RequestBody JsonNode input) throws IOException {
        if (origin != null || !"1".equals(marker)) throw new ResponseStatusException(FORBIDDEN);
        if (input.toString().length() > 400000 || input.path("jobs").size() > 80)
            throw new ResponseStatusException(PAYLOAD_TOO_LARGE);
        try {
            var result = service.save(input, false);
            return Map.of("updated", result.get("updated"), "active", result.get("jobs").size());
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(BAD_REQUEST);
        }
    }
}
