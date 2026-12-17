package cn.shangan.life;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.util.Set;
import static org.springframework.http.HttpStatus.*;

@Configuration
public class SessionGuard implements WebMvcConfigurer, HandlerInterceptor {
    private final Accounts accounts;

    public SessionGuard(Accounts accounts) {
        this.accounts = accounts;
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(this).addPathPatterns("/api/**");
    }

    @Override
    public boolean preHandle(HttpServletRequest req, HttpServletResponse res, Object handler) {
        res.setHeader("Cache-Control","no-store");
        if (!(handler instanceof HandlerMethod method)) return true;
        boolean auth = AuthController.class.isAssignableFrom(method.getBeanType());
        String action = method.getMethod().getName();
        boolean write = !"GET".equals(req.getMethod()) && !"HEAD".equals(req.getMethod());
        if (write && "cross-site".equals(req.getHeader("Sec-Fetch-Site")))
            throw new ResponseStatusException(FORBIDDEN);
        if (auth && Set.of("register","login").contains(action)) {
            if (!"1".equals(req.getHeader("X-Life"))) throw new ResponseStatusException(FORBIDDEN);
            return true;
        }

        var session = req.getSession(false);
        if (session == null || !(session.getAttribute("account") instanceof Account user))
            throw new ResponseStatusException(UNAUTHORIZED);
        if (!user.equals(accounts.find(user.username()))) {
            session.invalidate();
            throw new ResponseStatusException(UNAUTHORIZED);
        }
        // The token also stops old tabs from saving one user's data under a new session.
        if (write && !session.getAttribute("csrf").equals(req.getHeader("X-Life")))
            throw new ResponseStatusException(FORBIDDEN);
        if (user.changeRequired() && !auth) throw new ResponseStatusException(FORBIDDEN);
        req.setAttribute("account",user);
        return true;
    }
}
