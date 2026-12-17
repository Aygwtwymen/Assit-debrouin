import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.Duration;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executors;

/**
 * Hiwar: serves the web app (index.html, style.css, script.js) and forwards chat
 * requests to the free Groq API, so the API key never reaches the browser.
 * JDK only (Java 11+). Run from this folder:  java Server.java
 */
public class Server {

    // Only these files are ever served (so .env and the source stay private)
    static final Map<String, String[]> FILES = new HashMap<>();
    static {
        FILES.put("/", new String[]{"index.html", "text/html; charset=utf-8"});
        FILES.put("/index.html", new String[]{"index.html", "text/html; charset=utf-8"});
        FILES.put("/style.css", new String[]{"style.css", "text/css; charset=utf-8"});
        FILES.put("/script.js", new String[]{"script.js", "application/javascript; charset=utf-8"});
    }

    static final Map<String, String> DOTENV = new HashMap<>();
    static final Map<String, Deque<Long>> HITS = new ConcurrentHashMap<>();
    static final HttpClient HTTP = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(15)).build();
    static final int MAX_BODY = 200_000;
    static final int RATE_LIMIT_PER_MINUTE = 12;

    static volatile String apiKey;
    static String apiUrl, model, systemPrompt;

    public static void main(String[] args) throws Exception {
        loadDotEnv();
        apiKey = env("GROQ_API_KEY", "");
        apiUrl = env("API_URL", "https://api.groq.com/openai/v1/chat/completions");
        model = env("GROQ_MODEL", "openai/gpt-oss-120b");
        systemPrompt = env("SYSTEM_PROMPT",
                "You are Hiwar, a friendly and thoughtful AI assistant. "
                + "Always reply in the same language the user writes in. "
                + "Be clear and concise, and use Markdown when it helps.");
        int port = Integer.parseInt(env("PORT", "3000"));

        if (apiKey.isEmpty()) {
            System.out.println("ERROR: GROQ_API_KEY is not configured. Set it in the hosting environment before accepting public traffic.");
        }
        if (!Files.exists(Paths.get("index.html"))) {
            System.err.println("index.html not found. Run the server from the project folder.");
            System.exit(1);
        }

        HttpServer server = HttpServer.create(new InetSocketAddress(port), 0);
        server.createContext("/api/chat", Server::handleChat);
        server.createContext("/api/status", Server::handleStatus);
        server.createContext("/api/setup", Server::handleSetup);
        server.createContext("/", Server::handleStatic);
        server.setExecutor(Executors.newFixedThreadPool(16));
        server.start();
        System.out.println("Hiwar is running at http://localhost:" + port);
    }

    // ---------- config ----------

    static String env(String key, String fallback) {
        String v = System.getenv(key);
        if (v == null || v.isBlank()) v = DOTENV.get(key);
        return (v == null || v.isBlank()) ? fallback : v.trim();
    }

    static void loadDotEnv() {
        Path p = Paths.get(".env");
        if (!Files.exists(p)) return;
        try {
            for (String line : Files.readAllLines(p, StandardCharsets.UTF_8)) {
                line = line.trim();
                if (line.isEmpty() || line.startsWith("#")) continue;
                int eq = line.indexOf('=');
                if (eq < 1) continue;
                String k = line.substring(0, eq).trim();
                String v = line.substring(eq + 1).trim();
                if (v.length() >= 2 && ((v.startsWith("\"") && v.endsWith("\""))
                        || (v.startsWith("'") && v.endsWith("'")))) {
                    v = v.substring(1, v.length() - 1);
                }
                DOTENV.put(k, v);
            }
        } catch (IOException e) {
            System.err.println("Could not read .env: " + e.getMessage());
        }
    }

    // ---------- first-run key setup (only from this computer) ----------

    static void handleStatus(HttpExchange ex) throws IOException {
        sendJson(ex, 200, "{\"ready\":" + !apiKey.isEmpty() + "}");
    }

    static void handleSetup(HttpExchange ex) throws IOException {
        if (!"POST".equals(ex.getRequestMethod())) {
            sendJson(ex, 405, error("Use POST."));
            return;
        }
        boolean local = ex.getRemoteAddress().getAddress().isLoopbackAddress()
                && ex.getRequestHeaders().getFirst("X-Forwarded-For") == null;
        if (!local) {
            sendJson(ex, 403, error("Setup is only allowed from the computer running the server. Set GROQ_API_KEY on your host instead."));
            return;
        }
        String key = new String(ex.getRequestBody().readNBytes(1000), StandardCharsets.UTF_8).trim();
        if (!key.matches("[A-Za-z0-9_\\-]{20,200}")) {
            sendJson(ex, 400, error("That does not look like a valid API key."));
            return;
        }
        try {
            saveKey(key);
            apiKey = key;
            sendJson(ex, 200, "{\"ready\":true}");
        } catch (IOException e) {
            sendJson(ex, 500, error("Could not save .env: " + e.getMessage()));
        }
    }

    static void saveKey(String key) throws IOException {
        Path p = Paths.get(".env");
        java.util.List<String> lines = new java.util.ArrayList<>();
        if (Files.exists(p)) {
            for (String l : Files.readAllLines(p, StandardCharsets.UTF_8)) {
                if (!l.trim().startsWith("GROQ_API_KEY")) lines.add(l);
            }
        }
        lines.add("GROQ_API_KEY=" + key);
        Files.write(p, lines, StandardCharsets.UTF_8);
    }

    // ---------- /api/chat ----------

    static void handleChat(HttpExchange ex) throws IOException {
        try {
            if (!"POST".equals(ex.getRequestMethod())) {
                sendJson(ex, 405, error("Use POST."));
                return;
            }
            if (apiKey.isEmpty()) {
                sendJson(ex, 503, error("The AI service is temporarily unavailable. Please try again later."));
                return;
            }
            if (!allow(clientIp(ex))) {
                sendJson(ex, 429, error("Too many requests. Wait a minute and try again."));
                return;
            }
            byte[] raw = ex.getRequestBody().readNBytes(MAX_BODY + 1);
            if (raw.length > MAX_BODY) {
                sendJson(ex, 413, error("Message is too large."));
                return;
            }

            // The browser sends only the messages array: [{"role":"user","content":"..."}]
            String body = new String(raw, StandardCharsets.UTF_8).trim();
            if (!body.startsWith("[") || !body.endsWith("]")) {
                sendJson(ex, 400, error("Body must be a JSON array of messages."));
                return;
            }
            String inner = body.substring(1, body.length() - 1).trim();
            if (inner.isEmpty()) {
                sendJson(ex, 400, error("No messages."));
                return;
            }

            String payload = "{\"model\":\"" + jsonEscape(model) + "\","
                    + "\"messages\":[{\"role\":\"system\",\"content\":\"" + jsonEscape(systemPrompt) + "\"},"
                    + inner + "],\"temperature\":0.7,\"max_tokens\":2048}";

            HttpRequest req = HttpRequest.newBuilder(URI.create(apiUrl))
                    .timeout(Duration.ofSeconds(60))
                    .header("Content-Type", "application/json")
                    .header("Authorization", "Bearer " + apiKey)
                    .POST(HttpRequest.BodyPublishers.ofString(payload))
                    .build();

            HttpResponse<String> resp = HTTP.send(req, HttpResponse.BodyHandlers.ofString());
            int status = resp.statusCode();
            if (status >= 200 && status < 300) {
                sendJson(ex, 200, resp.body());
            } else {
                String b = resp.body() == null ? "" : resp.body().trim();
                sendJson(ex, 502, b.startsWith("{") ? b : error("The AI service returned an error (" + status + ")."));
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            sendJson(ex, 500, error("Request interrupted."));
        } catch (Exception e) {
            System.err.println("Chat error: " + e);
            sendJson(ex, 500, error("Could not reach the AI service."));
        }
    }

    static String clientIp(HttpExchange ex) {
        String fwd = ex.getRequestHeaders().getFirst("X-Forwarded-For");
        if (fwd != null && !fwd.isBlank()) return fwd.split(",")[0].trim();
        return ex.getRemoteAddress().getAddress().getHostAddress();
    }

    static boolean allow(String ip) {
        long now = System.currentTimeMillis();
        Deque<Long> q = HITS.computeIfAbsent(ip, k -> new ArrayDeque<>());
        synchronized (q) {
            while (!q.isEmpty() && now - q.peekFirst() > 60_000) q.pollFirst();
            if (q.size() >= RATE_LIMIT_PER_MINUTE) return false;
            q.addLast(now);
            return true;
        }
    }

    static String error(String message) {
        return "{\"error\":{\"message\":\"" + jsonEscape(message) + "\"}}";
    }

    static String jsonEscape(String s) {
        StringBuilder sb = new StringBuilder(s.length() + 16);
        for (char c : s.toCharArray()) {
            switch (c) {
                case '"': sb.append("\\\""); break;
                case '\\': sb.append("\\\\"); break;
                case '\n': sb.append("\\n"); break;
                case '\r': sb.append("\\r"); break;
                case '\t': sb.append("\\t"); break;
                default:
                    if (c < 0x20) sb.append(String.format("\\u%04x", (int) c));
                    else sb.append(c);
            }
        }
        return sb.toString();
    }

    static void sendJson(HttpExchange ex, int status, String json) throws IOException {
        byte[] out = json.getBytes(StandardCharsets.UTF_8);
        ex.getResponseHeaders().set("Content-Type", "application/json; charset=utf-8");
        ex.sendResponseHeaders(status, out.length);
        try (OutputStream os = ex.getResponseBody()) {
            os.write(out);
        }
    }

    // ---------- static files (whitelist only) ----------

    static void handleStatic(HttpExchange ex) throws IOException {
        String method = ex.getRequestMethod();
        if (!"GET".equals(method) && !"HEAD".equals(method)) {
            ex.sendResponseHeaders(405, -1);
            ex.close();
            return;
        }
        String[] entry = FILES.get(ex.getRequestURI().getPath());
        if (entry == null || !Files.isRegularFile(Paths.get(entry[0]))) {
            byte[] nf = "Not found".getBytes(StandardCharsets.UTF_8);
            ex.getResponseHeaders().set("Content-Type", "text/plain; charset=utf-8");
            ex.sendResponseHeaders(404, nf.length);
            try (OutputStream os = ex.getResponseBody()) {
                os.write(nf);
            }
            return;
        }
        byte[] data = Files.readAllBytes(Paths.get(entry[0]));
        ex.getResponseHeaders().set("Content-Type", entry[1]);
        ex.getResponseHeaders().set("Cache-Control", "no-cache");
        if ("HEAD".equals(method)) {
            ex.sendResponseHeaders(200, -1);
            ex.close();
            return;
        }
        ex.sendResponseHeaders(200, data.length);
        try (OutputStream os = ex.getResponseBody()) {
            os.write(data);
        }
    }
}
