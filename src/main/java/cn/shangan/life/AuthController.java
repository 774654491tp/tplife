package cn.shangan.life;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import static org.springframework.http.HttpStatus.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    record Credentials(String username, String password) {}
    record PasswordChange(String currentPassword, String newPassword) {}
    record Profile(String username, boolean admin, boolean changeRequired, String csrf) {}
    private final Accounts accounts;
    private final Map<String,Integer> attempts = new HashMap<>();
    private long window;

    public AuthController(Accounts accounts) { this.accounts = accounts; }

    private synchronized void throttle(String key) {
        long minute = Instant.now().getEpochSecond() / 60;
        if (minute != window) { attempts.clear(); window = minute; }
        if (attempts.merge("*",1,Integer::sum) > 80 || attempts.merge(key,1,Integer::sum) > 12)
            throw new ResponseStatusException(TOO_MANY_REQUESTS);
    }

    @GetMapping("/me")
    public Profile me(@RequestAttribute("account") Account user, HttpServletRequest req) {
        return new Profile(user.username(),user.admin(),user.changeRequired(),
                (String) req.getSession(false).getAttribute("csrf"));
    }

    private Profile signIn(Account user, HttpServletRequest req) {
        var previous = req.getSession(false);
        if (previous != null) previous.invalidate();
        var session = req.getSession(true);
        session.setAttribute("account",user);
        session.setAttribute("csrf", UUID.randomUUID().toString());
        return me(user,req);
    }

    @PostMapping(value="/register", consumes="application/json")
    @ResponseStatus(HttpStatus.CREATED)
    public Profile register(@RequestBody Credentials input, HttpServletRequest req) {
        throttle("register:"+req.getRemoteAddr());
        try {
            return signIn(accounts.register(input.username(),input.password()),req);
        } catch (DuplicateKeyException e) {
            throw new ResponseStatusException(CONFLICT);
        }
    }

    @PostMapping(value="/login", consumes="application/json")
    public Profile login(@RequestBody Credentials input, HttpServletRequest req) {
        throttle("login:"+Accounts.canonical(input.username()));
        return signIn(accounts.authenticate(input.username(),input.password()),req);
    }

    @PostMapping(value="/password", consumes="application/json")
    public Profile password(@RequestAttribute("account") Account user, @RequestBody PasswordChange input,
                            HttpServletRequest req) {
        throttle("password:"+user.id());
        return signIn(accounts.change(user,input.currentPassword(),input.newPassword()),req);
    }

    @PostMapping("/logout")
    @ResponseStatus(NO_CONTENT)
    public void logout(HttpServletRequest req) {
        req.getSession(false).invalidate();
    }
}
