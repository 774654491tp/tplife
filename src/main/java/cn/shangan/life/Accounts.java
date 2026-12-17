package cn.shangan.life;

import jakarta.annotation.PostConstruct;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.text.Normalizer;
import java.util.Locale;
import java.util.UUID;
import static org.springframework.http.HttpStatus.*;

@Service
public class Accounts {
    private final JdbcTemplate db;
    private final String dummy = Passwords.hash(UUID.randomUUID().toString());

    public Accounts(JdbcTemplate db) {
        this.db = db;
    }

    @PostConstruct
    void bootstrap() throws IOException {
        // The pre-account release always wrote the owner's data to study_plan.id = 1.
        if (db.queryForObject("SELECT COUNT(*) FROM life_account WHERE id=1", Integer.class) != 0) return;
        String password = System.getenv("LIFE_ADMIN_PASSWORD");
        Path file = Path.of("data/admin.initial.hash");
        String hash;
        if (password != null && !password.isBlank()) hash = Passwords.hash(password);
        else if (Files.isRegularFile(file)) hash = Files.readString(file).trim();
        else return; // ID 1 and the name admin remain reserved even on an unconfigured deployment.
        db.update("INSERT INTO life_account(id,username,password_hash,is_admin,change_required) VALUES(1,'admin',?,TRUE,TRUE)",hash);
    }

    static String canonical(String name) {
        String value = Normalizer.normalize(name == null ? "" : name, Normalizer.Form.NFKC)
                .strip().toLowerCase(Locale.ROOT);
        if (!value.matches("[a-z0-9_\\p{IsHan}]{2,32}")) throw new ResponseStatusException(BAD_REQUEST);
        return value;
    }

    static void validate(String password) {
        if (password == null || password.isBlank() || password.length() < 8 || password.length() > 128)
            throw new ResponseStatusException(BAD_REQUEST);
    }

    @Transactional
    public Account register(String username, String password) {
        String name = canonical(username);
        validate(password);
        if ("admin".equals(name)) throw new ResponseStatusException(CONFLICT);
        db.update("INSERT INTO life_account(username,password_hash) VALUES(?,?)", name, Passwords.hash(password));
        Account account = find(name);
        db.update("INSERT INTO study_plan(id,revision) VALUES(?,0)", account.id());
        return account;
    }

    Account find(String name) {
        return db.query("SELECT id,username,is_admin,change_required,session_version FROM life_account WHERE username=?",
                (rs,i) -> new Account(rs.getInt(1),rs.getString(2),rs.getBoolean(3),rs.getBoolean(4),rs.getLong(5)),
                name).stream().findFirst().orElse(null);
    }

    Account authenticate(String username, String password) {
        if (password == null || password.length() > 128) throw new ResponseStatusException(BAD_REQUEST);
        String name = canonical(username);
        Account account = find(name);
        String hash = account == null ? dummy :
                db.queryForObject("SELECT password_hash FROM life_account WHERE id=? AND session_version=?",
                        String.class, account.id(), account.version());
        if (!Passwords.matches(password, hash) || account == null) throw new ResponseStatusException(UNAUTHORIZED);
        return account;
    }

    @Transactional
    public Account change(Account account, String currentPassword, String newPassword) {
        validate(newPassword);
        if (newPassword.equals(currentPassword)) throw new ResponseStatusException(BAD_REQUEST);
        authenticate(account.username(),currentPassword);
        int changed = db.update("""
                UPDATE life_account SET password_hash=?, change_required=FALSE, session_version=session_version+1
                WHERE id=? AND session_version=?
                """, Passwords.hash(newPassword), account.id(), account.version());
        if (changed != 1) throw new ResponseStatusException(UNAUTHORIZED);
        return find(account.username());
    }
}
