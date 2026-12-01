import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.*;
import org.postgresql.util.PasswordUtil;
import org.springframework.security.crypto.argon2.Argon2PasswordEncoder;

public final class PrepararBanco {
    private static final String DB = "agrosense_demo";
    private static final String USER = "agrosense_demo_app";
    private static final String MAIL = "gestor@agrosense.test";

    public static void main(String[] args) throws Exception {
        try {
            run(Integer.parseInt(args[0]), Path.of(args[1]));
        } catch (Exception e) {
            System.err.println("Preparacao interrompida: " + e.getMessage());
            System.exit(1);
        }
    }

    private static void run(int port, Path sql) throws Exception {
        String adminPg = env("DEMO_POSTGRES_USER");
        String pgPassword = env("DEMO_POSTGRES_PASSWORD");
        String dbPassword = env("DEMO_APP_DB_PASSWORD");
        String webPassword = env("DEMO_WEB_PASSWORD");
        if (webPassword.length() < 15 || webPassword.length() > 128)
            throw new IllegalArgumentException("Use de 15 a 128 caracteres na senha do site.");
        if (dbPassword.length() < 15 || dbPassword.length() > 128)
            throw new IllegalArgumentException("Use de 15 a 128 caracteres na senha do banco da aplicacao.");
        if (dbPassword.equals(webPassword) || pgPassword.equals(dbPassword) || pgPassword.equals(webPassword))
            throw new IllegalArgumentException("Use senhas diferentes para as tres contas.");
        String[] sitePasswords = {webPassword, env("DEMO_TECNICO_PASSWORD"), env("DEMO_OPERADOR_PASSWORD")};
        var used = new java.util.HashSet<>(java.util.List.of(pgPassword, dbPassword));
        for (String password : sitePasswords) {
            if (password.length() < 15 || password.length() > 128 || !used.add(password))
                throw new IllegalArgumentException("Use senhas distintas de 15 a 128 caracteres.");
        }
        String base = "jdbc:postgresql://127.0.0.1:" + port + "/";
        boolean created = false;
        try (Connection pg = DriverManager.getConnection(base + "postgres", adminPg, pgPassword);
             Statement s = pg.createStatement()) {
            try (ResultSet lock = s.executeQuery("SELECT pg_try_advisory_lock(550018881)")) {
                lock.next();
                if (!lock.getBoolean(1)) throw new IllegalStateException("Outra configuracao esta em andamento.");
            }
            try (ResultSet rs = s.executeQuery("SELECT EXISTS (SELECT FROM pg_database WHERE datname='" + DB
                  + "') OR EXISTS (SELECT FROM pg_roles WHERE rolname='" + USER + "')")) {
                rs.next();
                if (rs.getBoolean(1)) throw new IllegalStateException(
                    "O banco ou o usuario de demonstracao ja existe. Nenhum dado foi alterado.");
            }
            String verifier = PasswordUtil.encodeScramSha256(dbPassword.toCharArray());
            if (!verifier.matches("[A-Za-z0-9+:/=$-]+")) throw new IllegalStateException("Verificador invalido.");
            s.execute("CREATE ROLE " + USER + " LOGIN PASSWORD '" + verifier + "'");
            created = true;
            s.execute("CREATE DATABASE " + DB + " TEMPLATE template0 ENCODING 'UTF8'");
            s.execute("REVOKE CONNECT, TEMPORARY ON DATABASE " + DB + " FROM PUBLIC");
            s.execute("GRANT CONNECT ON DATABASE " + DB + " TO " + USER);
            try (Connection demo = DriverManager.getConnection(base + DB, adminPg, pgPassword);
                 Statement commands = demo.createStatement()) {
                demo.setAutoCommit(false);
                commands.execute("SET LOCAL search_path TO public");
                for (String file : new String[]{"01_schema.sql", "02_ordens_servico.sql", "03_dados_demo.sql"}) {
                    commands.execute(Files.readString(sql.resolve(file), StandardCharsets.UTF_8).replaceFirst("^\ufeff", ""));
                }
                Path migrations = sql.getParent().resolve("backend/sql");
                try (var files = Files.list(migrations)) {
                    for (Path file : files.filter(f -> f.toString().endsWith(".sql")).sorted().toList()) {
                        String script = Files.readString(file).replaceFirst("^\ufeff","")
                            .replaceAll("(?im)^\\s*(BEGIN|COMMIT);\\s*$","")
                            .replace("TO agrosense;", "TO " + USER + ";")
                            .replace("'agrosense'", "'" + USER + "'");
                        commands.execute(script);
                    }
                }
                var encoder = new Argon2PasswordEncoder(16, 32, 1, 19456, 2);
                String[][] users = {{"Gestor", MAIL, "GESTOR"},
                    {"Técnico de manutenção", "tecnico@agrosense.test", "TECNICO"},
                    {"Operador", "operador@agrosense.test", "OPERADOR"}};
                try (PreparedStatement q = demo.prepareStatement(
                        "INSERT INTO public.usuario(nome,email,senha_hash,perfil) VALUES (?,?,?,?)")) {
                    for (int i = 0; i < users.length; i++) {
                        q.setString(1, users[i][0]);
                        q.setString(2, users[i][1]);
                        q.setString(3, encoder.encode(sitePasswords[i]));
                        q.setString(4, users[i][2]);
                        q.executeUpdate();
                    }
                }
                commands.execute("INSERT INTO tecnico_setor(tecnico_id,setor_id) SELECT u.id,s.id FROM usuario u CROSS JOIN setor s WHERE u.perfil='TECNICO'");
                commands.execute("GRANT USAGE ON SCHEMA public TO " + USER);
                commands.execute("GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA public TO " + USER);
                commands.execute("GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO " + USER);
                commands.execute("REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC");
                commands.execute("GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO " + USER);
                demo.commit();
            }
        } catch (Exception e) {
            if (created) {
                System.err.println("A preparacao pode ter ficado incompleta. O pacote nao apaga banco nem usuario.");
                System.err.println("Guarde esta mensagem e verifique apenas a base de demonstracao antes de repetir.");
            }
            throw e;
        }
        try (Connection c = DriverManager.getConnection(base + DB, USER, dbPassword);
             Statement s = c.createStatement();
             ResultSet rs = s.executeQuery("SELECT count(*) FROM public.maquina")) {
            rs.next();
            System.out.println("Banco local pronto. Maquinas de demonstracao: " + rs.getInt(1));
            System.out.println("E-mail para entrar no AgroSense: " + MAIL);
        }
    }

    private static String env(String name) {
        String value = System.getenv(name);
        if (value == null || value.isEmpty()) throw new IllegalArgumentException("Falta a configuracao " + name);
        return value;
    }
}
