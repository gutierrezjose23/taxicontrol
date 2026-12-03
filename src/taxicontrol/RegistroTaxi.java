package taxicontrol;

import java.io.IOException;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Collections;
import java.util.List;

public class RegistroTaxi {

    public static final String PERSONAL = "Sueldo personal";
    public static final String COMBUSTIBLE = "Combustible";
    public static final String MANTENIMIENTO = "Mantenimiento";
    public static final String AHORROS = "Ahorros";
    public static final String OPERATIVO = "Dinero operativo";

    private static final String[] BOLSILLOS = {
        PERSONAL, COMBUSTIBLE, MANTENIMIENTO, AHORROS, OPERATIVO
    };

    private final List<Movimiento> movimientos = new ArrayList<>();
    private final Path archivo;
    private BigDecimal sueldoDiario = new BigDecimal("100.00");

    public RegistroTaxi() throws IOException {
        archivo = Path.of(System.getProperty("user.home"), ".taxicontrol",
                "movimientos.txt");
        cargar();
    }

    public static final class Movimiento {
        public final LocalDate fecha;
        public final String tipo;
        public final String descripcion;
        public final BigDecimal ingreso;
        public final BigDecimal gasto;
        public final String origen;
        public final String destino;
        public final BigDecimal montoTransferido;

        private Movimiento(LocalDate fecha, String tipo, String descripcion,
                BigDecimal ingreso, BigDecimal gasto, String origen,
                String destino, BigDecimal montoTransferido) {
            this.fecha = fecha;
            this.tipo = tipo;
            this.descripcion = descripcion;
            this.ingreso = ingreso;
            this.gasto = gasto;
            this.origen = origen;
            this.destino = destino;
            this.montoTransferido = montoTransferido;
        }
    }

    public List<Movimiento> getMovimientos() {
        return Collections.unmodifiableList(movimientos);
    }

    public String[] getBolsillos() {
        return BOLSILLOS.clone();
    }

    public BigDecimal getSueldoDiario() {
        return sueldoDiario;
    }

    public void setSueldoDiario(BigDecimal sueldo) throws IOException {
        validarMonto(sueldo);
        sueldoDiario = sueldo;
        guardar();
    }

    public void registrarIngreso(String descripcion, BigDecimal monto)
            throws IOException {
        validarMontoPositivo(monto);
        movimientos.add(new Movimiento(LocalDate.now(), "Ingreso",
                descripcion, monto, BigDecimal.ZERO, null, null,
                BigDecimal.ZERO));
        guardar();
    }

    public void registrarGasto(String descripcion, BigDecimal monto)
            throws IOException {
        validarMontoPositivo(monto);
        movimientos.add(new Movimiento(LocalDate.now(), "Gasto",
                descripcion, BigDecimal.ZERO, monto, null, null,
                BigDecimal.ZERO));
        guardar();
    }

    public void transferir(String origen, String destino, BigDecimal monto)
            throws IOException {
        validarMontoPositivo(monto);
        if (!esBolsillo(origen) || !esBolsillo(destino) || origen.equals(destino)) {
            throw new IllegalArgumentException("Selecciona dos bolsillos distintos.");
        }
        if (getSaldoBolsillo(origen).compareTo(monto) < 0) {
            throw new IllegalArgumentException(
                    "El bolsillo de origen no tiene saldo suficiente.");
        }
        movimientos.add(new Movimiento(LocalDate.now(), "Transferencia",
                origen + " → " + destino, BigDecimal.ZERO, BigDecimal.ZERO,
                origen, destino, monto));
        guardar();
    }

    public BigDecimal calcularIngresos(LocalDate fecha) {
        return sumar(fecha, true);
    }

    public BigDecimal calcularGastos(LocalDate fecha) {
        return sumar(fecha, false);
    }

    public BigDecimal calcularIngresosTotales() {
        return sumar(null, true);
    }

    public BigDecimal calcularGastosTotales() {
        return sumar(null, false);
    }

    public BigDecimal calcularGanancia(LocalDate fecha) {
        return calcularIngresos(fecha).subtract(calcularGastos(fecha));
    }

    public BigDecimal calcularGananciaTotal() {
        return calcularIngresosTotales().subtract(calcularGastosTotales());
    }

    public BigDecimal getSaldoBolsillo(String bolsillo) {
        BigDecimal saldo = BigDecimal.ZERO;
        for (Movimiento movimiento : movimientos) {
            if (movimiento.tipo.equals("Ingreso")
                    && bolsillo.equals(OPERATIVO)) {
                saldo = saldo.add(movimiento.ingreso);
            } else if (movimiento.tipo.equals("Gasto")
                    && bolsillo.equals(OPERATIVO)) {
                saldo = saldo.subtract(movimiento.gasto);
            } else if (movimiento.tipo.equals("Transferencia")) {
                if (bolsillo.equals(movimiento.origen)) {
                    saldo = saldo.subtract(movimiento.montoTransferido);
                }
                if (bolsillo.equals(movimiento.destino)) {
                    saldo = saldo.add(movimiento.montoTransferido);
                }
            }
        }
        return saldo;
    }

    public BigDecimal sueldoRetirableHoy() {
        BigDecimal ganancia = calcularGanancia(LocalDate.now()).max(BigDecimal.ZERO);
        BigDecimal saldoOperativo = getSaldoBolsillo(OPERATIVO).max(BigDecimal.ZERO);
        BigDecimal asignadoHoy = BigDecimal.ZERO;
        for (Movimiento movimiento : movimientos) {
            if (movimiento.fecha.equals(LocalDate.now())
                    && movimiento.tipo.equals("Transferencia")
                    && PERSONAL.equals(movimiento.destino)) {
                asignadoHoy = asignadoHoy.add(movimiento.montoTransferido);
            }
        }
        BigDecimal restanteSueldo = sueldoDiario.subtract(asignadoHoy).max(BigDecimal.ZERO);
        BigDecimal restanteGanancia = ganancia.subtract(asignadoHoy).max(BigDecimal.ZERO);
        return restanteSueldo.min(restanteGanancia).min(saldoOperativo);
    }

    public BigDecimal asignarSueldoHoy() throws IOException {
        BigDecimal asignable = sueldoRetirableHoy();
        if (asignable.signum() > 0) {
            transferir(OPERATIVO, PERSONAL, asignable);
        }
        return asignable;
    }

    private BigDecimal sumar(LocalDate fecha, boolean ingresos) {
        BigDecimal total = BigDecimal.ZERO;
        for (Movimiento movimiento : movimientos) {
            if ((fecha == null || movimiento.fecha.equals(fecha))
                    && (ingresos ? movimiento.tipo.equals("Ingreso")
                    : movimiento.tipo.equals("Gasto"))) {
                total = total.add(ingresos ? movimiento.ingreso : movimiento.gasto);
            }
        }
        return total;
    }

    private void cargar() throws IOException {
        if (!Files.exists(archivo)) {
            return;
        }
        int numeroLinea = 0;
        for (String linea : Files.readAllLines(archivo, StandardCharsets.UTF_8)) {
            numeroLinea++;
            if (linea.isBlank()) {
                continue;
            }
            String[] partes = linea.split("\\t", -1);
            try {
                if (partes[0].equals("CONFIG")) {
                    sueldoDiario = new BigDecimal(partes[1]);
                    continue;
                }
                if (partes.length != 8) {
                    throw new IllegalArgumentException("formato incorrecto");
                }
                String descripcion = new String(
                        Base64.getDecoder().decode(partes[2]), StandardCharsets.UTF_8);
                movimientos.add(new Movimiento(LocalDate.parse(partes[0]),
                        partes[1], descripcion, new BigDecimal(partes[3]),
                        new BigDecimal(partes[4]),
                        partes[5].isEmpty() ? null : partes[5],
                        partes[6].isEmpty() ? null : partes[6],
                        new BigDecimal(partes[7])));
            } catch (RuntimeException ex) {
                throw new IOException("No se pudo leer la línea " + numeroLinea
                        + " de " + archivo + ".", ex);
            }
        }
    }

    private void guardar() throws IOException {
        Files.createDirectories(archivo.getParent());
        List<String> lineas = new ArrayList<>();
        lineas.add("CONFIG\t" + sueldoDiario.toPlainString());
        for (Movimiento movimiento : movimientos) {
            String descripcion = Base64.getEncoder().encodeToString(
                    movimiento.descripcion.getBytes(StandardCharsets.UTF_8));
            lineas.add(String.join("\t",
                    movimiento.fecha.toString(),
                    movimiento.tipo,
                    descripcion,
                    movimiento.ingreso.toPlainString(),
                    movimiento.gasto.toPlainString(),
                    movimiento.origen == null ? "" : movimiento.origen,
                    movimiento.destino == null ? "" : movimiento.destino,
                    movimiento.montoTransferido.toPlainString()));
        }
        Files.write(archivo, lineas, StandardCharsets.UTF_8);
    }

    private static boolean esBolsillo(String bolsillo) {
        for (String nombre : BOLSILLOS) {
            if (nombre.equals(bolsillo)) {
                return true;
            }
        }
        return false;
    }

    private static void validarMontoPositivo(BigDecimal monto) {
        validarMonto(monto);
        if (monto.signum() <= 0) {
            throw new IllegalArgumentException("El monto debe ser mayor que cero.");
        }
    }

    private static void validarMonto(BigDecimal monto) {
        if (monto == null || monto.signum() < 0) {
            throw new IllegalArgumentException("El monto no puede ser negativo.");
        }
    }
}
