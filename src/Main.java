import com.fastcgi.FCGIInterface;

import java.io.IOException;
import java.math.BigDecimal;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public class Main {
    private static final BigDecimal MIN_X = new BigDecimal("-3");
    private static final BigDecimal MAX_X = new BigDecimal("3");
    private static final BigDecimal MIN_Y = new BigDecimal("-5");
    private static final BigDecimal MAX_Y = new BigDecimal("3");
    private static final List<BigDecimal> ALLOWED_R = List.of(
            BigDecimal.ONE, BigDecimal.valueOf(2), BigDecimal.valueOf(3),
            BigDecimal.valueOf(4), BigDecimal.valueOf(5));

    public static void main(String[] args) throws IOException {
        FCGIInterface fcgi = new FCGIInterface();
        List<String> history = new ArrayList<>();
        while (fcgi.FCGIaccept() >= 0) {
            long startedAt = System.nanoTime();
            String method = FCGIInterface.request.params.getProperty("REQUEST_METHOD", "GET");
            try {
                switch (method) {
                    case "GET":
                        printContent("200 OK", "[" + String.join(",", history) + "]");
                        break;
                    case "DELETE":
                        history.clear();
                        printContent("200 OK", "{\"cleared\":true}");
                        break;
                    case "POST": {
                        int length = Integer.parseInt(FCGIInterface.request.params.getProperty("CONTENT_LENGTH", "0"));
                        if (length <= 0 || length > 16384) throw new IllegalArgumentException("Недопустимая длина тела запроса");
                        byte[] bytes = System.in.readNBytes(length);
                        if (bytes.length != length) throw new IllegalArgumentException("Тело запроса получено не полностью");
                        Map<String, String> data = parseBody(new String(bytes, StandardCharsets.UTF_8));
                        validate(data);
                        BigDecimal x = new BigDecimal(data.get("x"));
                        BigDecimal y = new BigDecimal(data.get("y"));
                        BigDecimal r = new BigDecimal(data.get("r"));
                        boolean hit = checkHit(x, y, r);
                        long currentTime = System.currentTimeMillis();
                        double workTimeMs = (System.nanoTime() - startedAt) / 1_000_000.0;
                        String result = toJson(x, y, r, hit, currentTime, workTimeMs);
                        history.add(result);
                        printContent("200 OK", result);
                        break;
                    }
                    default:
                        printContent("405 Method Not Allowed", "{\"error\":\"Поддерживаются только методы GET, POST и DELETE\"}");
                }
            } catch (IllegalArgumentException e) {
                printContent("400 Bad Request", "{\"error\":\"" + escapeJson(e.getMessage()) + "\"}");
            } catch (IOException e) {
                printContent("500 Internal Server Error", "{\"error\":\"Ошибка ввода-вывода\"}");
            } catch (RuntimeException e) {
                printContent("500 Internal Server Error", "{\"error\":\"Внутренняя ошибка сервера\"}");
            }
        }
    }

    private static Map<String, String> parseBody(String body) {
        Map<String, String> result = new HashMap<>();
        for (String pair : body.split("&")) {
            int pos = pair.indexOf('=');
            if (pos <= 0) throw new IllegalArgumentException("Некорректное поле формы");
            String key = URLDecoder.decode(pair.substring(0, pos), StandardCharsets.UTF_8);
            String value = URLDecoder.decode(pair.substring(pos + 1), StandardCharsets.UTF_8);
            if (result.put(key, value) != null) throw new IllegalArgumentException("Дублирующееся поле: " + key);
        }
        return result;
    }

    private static void validate(Map<String, String> data) {
        for (String key : List.of("x", "y", "r")) {
            if (!data.containsKey(key) || data.get(key).isBlank()) throw new IllegalArgumentException("Отсутствует параметр: " + key);
        }
        if (!data.get("x").matches("^-?(?:0|[1-9]\\d?)(?:\\.\\d{1,2})?$"))
            throw new IllegalArgumentException("X должен быть числом с не более чем 2 знаками после точки");
        if (!data.get("y").matches("^-?(?:0|[1-9]\\d*)$"))
            throw new IllegalArgumentException("Y должен быть целым числом от -5 до 3");
        if (!data.get("r").matches("^[1-5]$"))
            throw new IllegalArgumentException("R должен быть целым числом от 1 до 5");
        BigDecimal x = new BigDecimal(data.get("x"));
        BigDecimal y = new BigDecimal(data.get("y"));
        BigDecimal r = new BigDecimal(data.get("r"));
        if (x.compareTo(MIN_X) < 0 || x.compareTo(MAX_X) > 0) throw new IllegalArgumentException("X должен находиться в диапазоне [-3; 3]");
        if (y.compareTo(MIN_Y) < 0 || y.compareTo(MAX_Y) > 0) throw new IllegalArgumentException("Y должен находиться в диапазоне [-5; 3]");
        if (ALLOWED_R.stream().noneMatch(v -> v.compareTo(r) == 0)) throw new IllegalArgumentException("R должен быть одним из значений: 1, 2, 3, 4, 5");
    }

    static boolean checkHit(BigDecimal x, BigDecimal y, BigDecimal r) {
        BigDecimal zero = BigDecimal.ZERO;
        BigDecimal halfR = r.divide(BigDecimal.valueOf(2));
        boolean rectangle = x.compareTo(r.negate()) >= 0 && x.compareTo(zero) <= 0
                && y.compareTo(zero) >= 0 && y.compareTo(halfR) <= 0;
        boolean triangle = x.compareTo(zero) >= 0 && y.compareTo(zero) >= 0
                && x.add(y).compareTo(halfR) <= 0;
        boolean quarterCircle = x.compareTo(zero) >= 0 && y.compareTo(zero) <= 0
                && x.multiply(x).add(y.multiply(y)).compareTo(r.multiply(r)) <= 0;
        return rectangle || triangle || quarterCircle;
    }

    private static String toJson(BigDecimal x, BigDecimal y, BigDecimal r, boolean hit, long time, double workMs) {
        return "{\"x\":" + x.toPlainString() + ",\"y\":" + y.toPlainString()
                + ",\"r\":" + r.toPlainString() + ",\"isHit\":" + hit
                + ",\"currentTime\":" + time + ",\"workTime\":"
                + String.format(java.util.Locale.US, "%.3f", workMs) + "}";
    }

    private static String escapeJson(String value) {
        if (value == null) return "Ошибка запроса";
        return value.replace("\\", "\\\\").replace("\"", "\\\"").replace("\n", " ").replace("\r", " ");
    }

    private static void printContent(String status, String content) {
        byte[] body = content.getBytes(StandardCharsets.UTF_8);
        System.out.print("Status: " + status + "\r\n");
        System.out.print("Content-Type: application/json; charset=utf-8\r\n");
        System.out.print("Content-Length: " + body.length + "\r\n");
        System.out.print("Cache-Control: no-store\r\n\r\n");
        System.out.write(body, 0, body.length);
        System.out.flush();
    }
}