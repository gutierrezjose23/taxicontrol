package taxicontrol;

import java.awt.BorderLayout;
import java.awt.CardLayout;
import java.awt.Color;
import java.awt.Dimension;
import java.awt.Font;
import java.awt.GridLayout;
import java.awt.Insets;
import java.io.IOException;
import java.math.BigDecimal;
import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import javax.swing.BorderFactory;
import javax.swing.Box;
import javax.swing.BoxLayout;
import javax.swing.JButton;
import javax.swing.JComboBox;
import javax.swing.JLabel;
import javax.swing.JOptionPane;
import javax.swing.JPanel;
import javax.swing.JScrollPane;
import javax.swing.JTable;
import javax.swing.JTextArea;
import javax.swing.JTextField;
import javax.swing.SwingConstants;
import javax.swing.event.DocumentEvent;
import javax.swing.event.DocumentListener;
import javax.swing.table.DefaultTableModel;

public class VentanaPrincipal extends javax.swing.JFrame {

    private static final Color AZUL = new Color(25, 43, 69);
    private static final Color AZUL_CLARO = new Color(49, 91, 145);
    private static final Color FONDO = new Color(242, 245, 249);
    private static final Color TEXTO = new Color(48, 59, 73);
    private static final DateTimeFormatter FECHA = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    private final RegistroTaxi registro;
    private final CardLayout tarjetas = new CardLayout();
    private final JPanel contenido = new JPanel(tarjetas);
    private final Map<String, JLabel> valoresTarjetas = new LinkedHashMap<>();
    private final Map<String, JTextField> camposIngreso = new LinkedHashMap<>();
    private final Map<String, JTextField> camposGasto = new LinkedHashMap<>();
    private final JLabel totalIngreso = new JLabel("S/ 0.00");
    private final JLabel totalGasto = new JLabel("S/ 0.00");
    private final DefaultTableModel modeloHistorial = new DefaultTableModel(
            new Object[]{"Fecha", "Tipo", "Descripción", "Ingreso", "Gasto"}, 0) {
        @Override
        public boolean isCellEditable(int row, int column) {
            return false;
        }
    };
    private final JTable tablaHistorial = new JTable(modeloHistorial);
    private JTextField campoSueldo;
    private JComboBox<String> bolsilloOrigen;
    private JComboBox<String> bolsilloDestino;
    private JTextField campoTransferencia;
    private JPanel panelBolsillos;

    public VentanaPrincipal(RegistroTaxi registro) {
        this.registro = registro;
        setTitle("TaxiControl | Administración diaria");
        setDefaultCloseOperation(javax.swing.JFrame.EXIT_ON_CLOSE);
        setMinimumSize(new Dimension(900, 600));
        setSize(1100, 700);
        setLocationRelativeTo(null);
        setLayout(new BorderLayout());
        getContentPane().setBackground(FONDO);

        add(crearMenu(), BorderLayout.WEST);
        contenido.setBackground(FONDO);
        contenido.add(crearInicio(), "inicio");
        contenido.add(crearPanelRegistro(true), "ingresos");
        contenido.add(crearPanelRegistro(false), "gastos");
        contenido.add(crearPanelBolsillos(), "bolsillos");
        contenido.add(crearPanelHistorial(), "historial");
        contenido.add(crearPanelReportes(), "reportes");
        add(contenido, BorderLayout.CENTER);

        actualizarTodo();
    }

    private JPanel crearMenu() {
        JPanel menu = new JPanel();
        menu.setBackground(AZUL);
        menu.setPreferredSize(new Dimension(205, 0));
        menu.setBorder(BorderFactory.createEmptyBorder(24, 14, 18, 14));
        menu.setLayout(new BoxLayout(menu, BoxLayout.Y_AXIS));

        JLabel marca = new JLabel("TaxiControl");
        marca.setForeground(Color.WHITE);
        marca.setFont(new Font("SansSerif", Font.BOLD, 23));
        marca.setBorder(BorderFactory.createEmptyBorder(4, 8, 24, 0));
        marca.setAlignmentX(LEFT_ALIGNMENT);
        menu.add(marca);

        agregarBotonMenu(menu, "Inicio", "inicio");
        agregarBotonMenu(menu, "Ingresos", "ingresos");
        agregarBotonMenu(menu, "Gastos", "gastos");
        agregarBotonMenu(menu, "Mis bolsillos", "bolsillos");
        agregarBotonMenu(menu, "Historial", "historial");
        agregarBotonMenu(menu, "Reportes", "reportes");
        menu.add(Box.createVerticalGlue());

        JButton salir = new JButton("Salir");
        estilizarBotonMenu(salir);
        salir.addActionListener(e -> dispose());
        menu.add(salir);
        return menu;
    }

    private void agregarBotonMenu(JPanel menu, String texto, String destino) {
        JButton boton = new JButton(texto);
        estilizarBotonMenu(boton);
        boton.addActionListener(e -> {
            if (destino.equals("historial")) {
                actualizarHistorial();
            } else if (destino.equals("bolsillos")) {
                actualizarBolsillos();
            }
            tarjetas.show(contenido, destino);
        });
        menu.add(boton);
        menu.add(Box.createVerticalStrut(5));
    }

    private void estilizarBotonMenu(JButton boton) {
        boton.setAlignmentX(LEFT_ALIGNMENT);
        boton.setMaximumSize(new Dimension(Integer.MAX_VALUE, 42));
        boton.setPreferredSize(new Dimension(175, 42));
        boton.setHorizontalAlignment(SwingConstants.LEFT);
        boton.setMargin(new Insets(0, 14, 0, 8));
        boton.setFont(new Font("SansSerif", Font.PLAIN, 14));
        boton.setForeground(new Color(232, 238, 246));
        boton.setBackground(AZUL);
        boton.setBorderPainted(false);
        boton.setFocusPainted(false);
        boton.setOpaque(true);
    }

    private JPanel crearInicio() {
        JPanel raiz = crearPanelPagina();
        raiz.add(crearEncabezado("Resumen del día",
                "Controla tus ingresos, gastos y dinero disponible."), BorderLayout.NORTH);

        JPanel centro = new JPanel(new BorderLayout(0, 16));
        centro.setOpaque(false);
        JPanel cuadrícula = new JPanel(new GridLayout(2, 3, 16, 16));
        cuadrícula.setOpaque(false);
        agregarTarjeta(cuadrícula, "Ingresos del día", "ingresos", new Color(43, 133, 100));
        agregarTarjeta(cuadrícula, "Gastos del día", "gastos", new Color(204, 104, 79));
        agregarTarjeta(cuadrícula, "Ganancia neta", "ganancia", AZUL_CLARO);
        agregarTarjeta(cuadrícula, "Sueldo acumulado", "sueldo", new Color(112, 91, 166));
        agregarTarjeta(cuadrícula, "Fondo de mantenimiento", "mantenimiento", new Color(194, 139, 49));
        agregarTarjeta(cuadrícula, "Dinero disponible", "disponible", new Color(56, 125, 151));
        centro.add(cuadrícula, BorderLayout.CENTER);

        JLabel nota = new JLabel(
                "El dinero disponible corresponde al bolsillo operativo. "
                + "Las transferencias entre bolsillos no cuentan como ingresos ni gastos.");
        nota.setForeground(new Color(103, 113, 125));
        nota.setFont(new Font("SansSerif", Font.PLAIN, 12));
        nota.setBorder(BorderFactory.createEmptyBorder(5, 2, 0, 2));
        centro.add(nota, BorderLayout.SOUTH);
        raiz.add(centro, BorderLayout.CENTER);
        return raiz;
    }

    private void agregarTarjeta(JPanel contenedor, String titulo, String clave, Color acento) {
        JPanel tarjeta = new JPanel(new BorderLayout(0, 12));
        tarjeta.setBackground(Color.WHITE);
        tarjeta.setBorder(BorderFactory.createCompoundBorder(
                BorderFactory.createMatteBorder(0, 4, 0, 0, acento),
                BorderFactory.createEmptyBorder(18, 17, 18, 17)));
        JLabel textoTitulo = new JLabel(titulo);
        textoTitulo.setForeground(new Color(104, 114, 126));
        textoTitulo.setFont(new Font("SansSerif", Font.PLAIN, 14));
        JLabel valor = new JLabel("S/ 0.00");
        valor.setForeground(TEXTO);
        valor.setFont(new Font("SansSerif", Font.BOLD, 23));
        tarjeta.add(textoTitulo, BorderLayout.NORTH);
        tarjeta.add(valor, BorderLayout.CENTER);
        valoresTarjetas.put(clave, valor);
        contenedor.add(tarjeta);
    }

    private JPanel crearPanelRegistro(boolean ingreso) {
        JPanel raiz = crearPanelPagina();
        String titulo = ingreso ? "Registrar ingresos" : "Registrar gastos";
        raiz.add(crearEncabezado(titulo, ingreso
                ? "Ingresa cada fuente de ingreso del día."
                : "Registra tus gastos por categoría."), BorderLayout.NORTH);

        JPanel formulario = new JPanel(new BorderLayout(0, 20));
        formulario.setBackground(Color.WHITE);
        formulario.setBorder(BorderFactory.createCompoundBorder(
                BorderFactory.createLineBorder(new Color(229, 233, 239)),
                BorderFactory.createEmptyBorder(22, 24, 22, 24)));

        Map<String, JTextField> campos = ingreso ? camposIngreso : camposGasto;
        campos.clear();
        String[] nombres = ingreso
                ? new String[]{"Aplicaciones", "Carreras particulares", "Otros ingresos"}
                : new String[]{"GLP", "Gasolina", "Peajes", "Alimentación",
                    "Lavado", "Mantenimiento", "Reparaciones", "Otros gastos"};
        JPanel filas = new JPanel(new GridLayout(nombres.length, 2, 14, 12));
        filas.setOpaque(false);
        for (String nombre : nombres) {
            JLabel etiqueta = new JLabel(nombre);
            etiqueta.setForeground(TEXTO);
            etiqueta.setFont(new Font("SansSerif", Font.PLAIN, 14));
            JTextField campo = new JTextField("0.00");
            campo.setFont(new Font("SansSerif", Font.PLAIN, 14));
            campo.setBorder(BorderFactory.createCompoundBorder(
                    BorderFactory.createLineBorder(new Color(213, 220, 229)),
                    BorderFactory.createEmptyBorder(8, 10, 8, 10)));
            campos.put(nombre, campo);
            campo.getDocument().addDocumentListener(new DocumentListener() {
                @Override public void insertUpdate(DocumentEvent e) { actualizarTotalFormulario(ingreso); }
                @Override public void removeUpdate(DocumentEvent e) { actualizarTotalFormulario(ingreso); }
                @Override public void changedUpdate(DocumentEvent e) { actualizarTotalFormulario(ingreso); }
            });
            filas.add(etiqueta);
            filas.add(campo);
        }
        formulario.add(filas, BorderLayout.CENTER);

        JPanel pie = new JPanel(new BorderLayout(10, 0));
        pie.setOpaque(false);
        JLabel totalLabel = new JLabel(ingreso ? "Total de ingresos:" : "Total de gastos:");
        totalLabel.setFont(new Font("SansSerif", Font.BOLD, 15));
        JLabel total = ingreso ? totalIngreso : totalGasto;
        total.setFont(new Font("SansSerif", Font.BOLD, 19));
        total.setForeground(AZUL_CLARO);
        JPanel resumen = new JPanel(new BorderLayout(10, 0));
        resumen.setOpaque(false);
        resumen.add(totalLabel, BorderLayout.WEST);
        resumen.add(total, BorderLayout.CENTER);

        JButton registrar = crearBoton(ingreso ? "Guardar ingresos" : "Guardar gastos");
        registrar.addActionListener(e -> guardarFormulario(ingreso));
        pie.add(resumen, BorderLayout.CENTER);
        pie.add(registrar, BorderLayout.EAST);
        formulario.add(pie, BorderLayout.SOUTH);
        raiz.add(formulario, BorderLayout.CENTER);
        actualizarTotalFormulario(ingreso);
        return raiz;
    }

    private JPanel crearPanelBolsillos() {
        JPanel raiz = crearPanelPagina();
        raiz.add(crearEncabezado("Mis bolsillos",
                "Organiza el dinero sin alterar tus ingresos ni gastos."), BorderLayout.NORTH);

        panelBolsillos = new JPanel(new GridLayout(0, 2, 14, 14));
        panelBolsillos.setOpaque(false);
        JPanel centro = new JPanel(new BorderLayout(0, 18));
        centro.setOpaque(false);
        centro.add(panelBolsillos, BorderLayout.NORTH);

        JPanel acciones = new JPanel();
        acciones.setBackground(Color.WHITE);
        acciones.setBorder(BorderFactory.createCompoundBorder(
                BorderFactory.createLineBorder(new Color(229, 233, 239)),
                BorderFactory.createEmptyBorder(18, 18, 18, 18)));
        acciones.setLayout(new BoxLayout(acciones, BoxLayout.Y_AXIS));

        JLabel sueldoLabel = new JLabel("Sueldo personal objetivo por día (S/):");
        sueldoLabel.setFont(new Font("SansSerif", Font.BOLD, 14));
        campoSueldo = new JTextField(formatear(registro.getSueldoDiario()), 12);
        JButton guardarSueldo = crearBoton("Guardar sueldo objetivo");
        guardarSueldo.addActionListener(e -> guardarSueldo());
        JPanel filaSueldo = new JPanel();
        filaSueldo.setOpaque(false);
        filaSueldo.add(sueldoLabel);
        filaSueldo.add(campoSueldo);
        filaSueldo.add(guardarSueldo);

        JButton asignarSueldo = crearBoton("Asignar sueldo de hoy");
        asignarSueldo.addActionListener(e -> asignarSueldoHoy());
        JLabel ayuda = new JLabel("Si la ganancia de hoy no cubre el objetivo, se asignará "
                + "solo el monto disponible sin dejar el bolsillo operativo en negativo.");
        ayuda.setForeground(new Color(103, 113, 125));
        ayuda.setFont(new Font("SansSerif", Font.PLAIN, 12));
        acciones.add(filaSueldo);
        acciones.add(Box.createVerticalStrut(8));
        acciones.add(asignarSueldo);
        acciones.add(Box.createVerticalStrut(8));
        acciones.add(ayuda);
        acciones.add(Box.createVerticalStrut(20));
        acciones.add(new JLabel("Transferir entre bolsillos"));

        bolsilloOrigen = new JComboBox<>(registro.getBolsillos());
        bolsilloDestino = new JComboBox<>(registro.getBolsillos());
        bolsilloDestino.setSelectedItem(RegistroTaxi.AHORROS);
        campoTransferencia = new JTextField(10);
        JButton transferir = crearBoton("Transferir");
        transferir.addActionListener(e -> transferirBolsillo());
        JPanel filaTransferencia = new JPanel();
        filaTransferencia.setOpaque(false);
        filaTransferencia.add(new JLabel("Desde:"));
        filaTransferencia.add(bolsilloOrigen);
        filaTransferencia.add(new JLabel("Hacia:"));
        filaTransferencia.add(bolsilloDestino);
        filaTransferencia.add(new JLabel("S/:"));
        filaTransferencia.add(campoTransferencia);
        filaTransferencia.add(transferir);
        acciones.add(Box.createVerticalStrut(8));
        acciones.add(filaTransferencia);

        centro.add(acciones, BorderLayout.CENTER);
        raiz.add(centro, BorderLayout.CENTER);
        return raiz;
    }

    private JPanel crearPanelHistorial() {
        JPanel raiz = crearPanelPagina();
        raiz.add(crearEncabezado("Historial de movimientos",
                "Todos los registros se guardan en este equipo."), BorderLayout.NORTH);
        tablaHistorial.setRowHeight(29);
        tablaHistorial.setFont(new Font("SansSerif", Font.PLAIN, 13));
        tablaHistorial.getTableHeader().setFont(new Font("SansSerif", Font.BOLD, 13));
        tablaHistorial.setFillsViewportHeight(true);
        JScrollPane desplazamiento = new JScrollPane(tablaHistorial);
        desplazamiento.setBorder(BorderFactory.createLineBorder(new Color(225, 230, 237)));
        raiz.add(desplazamiento, BorderLayout.CENTER);
        return raiz;
    }

    private JPanel crearPanelReportes() {
        JPanel raiz = crearPanelPagina();
        raiz.add(crearEncabezado("Reportes",
                "Resumen de los movimientos registrados."), BorderLayout.NORTH);
        JTextArea texto = new JTextArea();
        texto.setEditable(false);
        texto.setFont(new Font("SansSerif", Font.PLAIN, 16));
        texto.setForeground(TEXTO);
        texto.setBackground(Color.WHITE);
        texto.setBorder(BorderFactory.createEmptyBorder(24, 24, 24, 24));
        JPanel reportes = new JPanel(new BorderLayout());
        reportes.add(texto, BorderLayout.CENTER);
        reportes.setBorder(BorderFactory.createLineBorder(new Color(229, 233, 239)));
        raiz.add(reportes, BorderLayout.CENTER);
        raiz.putClientProperty("reporte", texto);
        return raiz;
    }

    private JPanel crearPanelPagina() {
        JPanel panel = new JPanel(new BorderLayout(0, 22));
        panel.setBackground(FONDO);
        panel.setBorder(BorderFactory.createEmptyBorder(26, 28, 26, 28));
        return panel;
    }

    private JPanel crearEncabezado(String titulo, String subtitulo) {
        JPanel encabezado = new JPanel();
        encabezado.setOpaque(false);
        encabezado.setLayout(new BoxLayout(encabezado, BoxLayout.Y_AXIS));
        JLabel tituloLabel = new JLabel(titulo);
        tituloLabel.setForeground(TEXTO);
        tituloLabel.setFont(new Font("SansSerif", Font.BOLD, 25));
        JLabel subtituloLabel = new JLabel(subtitulo);
        subtituloLabel.setForeground(new Color(108, 117, 128));
        subtituloLabel.setFont(new Font("SansSerif", Font.PLAIN, 13));
        subtituloLabel.setBorder(BorderFactory.createEmptyBorder(5, 0, 0, 0));
        encabezado.add(tituloLabel);
        encabezado.add(subtituloLabel);
        return encabezado;
    }

    private JButton crearBoton(String texto) {
        JButton boton = new JButton(texto);
        boton.setFont(new Font("SansSerif", Font.BOLD, 13));
        boton.setForeground(Color.WHITE);
        boton.setBackground(AZUL_CLARO);
        boton.setFocusPainted(false);
        boton.setBorder(BorderFactory.createEmptyBorder(10, 16, 10, 16));
        boton.setOpaque(true);
        return boton;
    }

    private void actualizarTotalFormulario(boolean ingreso) {
        Map<String, JTextField> campos = ingreso ? camposIngreso : camposGasto;
        BigDecimal suma = BigDecimal.ZERO;
        boolean valido = true;
        for (JTextField campo : campos.values()) {
            try {
                suma = suma.add(leerMonto(campo.getText(), true));
            } catch (IllegalArgumentException ex) {
                valido = false;
                break;
            }
        }
        (ingreso ? totalIngreso : totalGasto).setText(valido ? moneda(suma) : "Revisa los montos");
    }

    private void guardarFormulario(boolean ingreso) {
        Map<String, JTextField> campos = ingreso ? camposIngreso : camposGasto;
        List<Map.Entry<String, BigDecimal>> registros = new ArrayList<>();
        try {
            for (Map.Entry<String, JTextField> campo : campos.entrySet()) {
                BigDecimal monto = leerMonto(campo.getValue().getText(), true);
                if (monto.signum() > 0) {
                    registros.add(Map.entry(campo.getKey(), monto));
                }
            }
            if (registros.isEmpty()) {
                mostrarError("Ingresa al menos un monto mayor que cero.");
                return;
            }
            for (Map.Entry<String, BigDecimal> movimiento : registros) {
                if (ingreso) {
                    registro.registrarIngreso(movimiento.getKey(), movimiento.getValue());
                } else {
                    registro.registrarGasto(movimiento.getKey(), movimiento.getValue());
                }
            }
            campos.values().forEach(campo -> campo.setText("0.00"));
            actualizarTodo();
            String aviso = "";
            if (!ingreso && registro.getSaldoBolsillo(RegistroTaxi.OPERATIVO).signum() < 0) {
                aviso = "\n\nAtención: el bolsillo operativo quedó con saldo negativo. "
                        + "Puedes transferir fondos desde otro bolsillo.";
            }
            JOptionPane.showMessageDialog(this,
                    (ingreso ? "Ingresos" : "Gastos") + " guardados correctamente." + aviso,
                    "TaxiControl", JOptionPane.INFORMATION_MESSAGE);
        } catch (IllegalArgumentException ex) {
            mostrarError(ex.getMessage());
        } catch (IOException ex) {
            mostrarError("No se pudo guardar la información:\n" + ex.getMessage());
        }
    }

    private void guardarSueldo() {
        try {
            registro.setSueldoDiario(leerMonto(campoSueldo.getText(), true));
            campoSueldo.setText(formatear(registro.getSueldoDiario()));
            mostrarMensaje("Sueldo diario actualizado.");
        } catch (IllegalArgumentException ex) {
            mostrarError(ex.getMessage());
        } catch (IOException ex) {
            mostrarError("No se pudo guardar el sueldo:\n" + ex.getMessage());
        }
    }

    private void asignarSueldoHoy() {
        try {
            BigDecimal monto = registro.asignarSueldoHoy();
            if (monto.signum() == 0) {
                mostrarError("No hay ganancia disponible para asignar el sueldo.");
            } else if (monto.compareTo(registro.getSueldoDiario()) < 0) {
                JOptionPane.showMessageDialog(this,
                        "La ganancia disponible no alcanza para el sueldo completo. "
                        + "Puedes retirar " + moneda(monto)
                        + " sin dejar el bolsillo operativo en negativo.",
                        "Sueldo parcial", JOptionPane.WARNING_MESSAGE);
            } else {
                mostrarMensaje("Se asignaron " + moneda(monto) + " a tu sueldo personal.");
            }
            actualizarTodo();
        } catch (IOException ex) {
            mostrarError("No se pudo guardar la asignación:\n" + ex.getMessage());
        }
    }

    private void transferirBolsillo() {
        try {
            String origen = (String) bolsilloOrigen.getSelectedItem();
            String destino = (String) bolsilloDestino.getSelectedItem();
            BigDecimal monto = leerMonto(campoTransferencia.getText(), false);
            registro.transferir(origen, destino, monto);
            campoTransferencia.setText("");
            actualizarTodo();
            mostrarMensaje("Transferencia guardada. No modifica tus ingresos ni gastos.");
        } catch (IllegalArgumentException ex) {
            mostrarError(ex.getMessage());
        } catch (IOException ex) {
            mostrarError("No se pudo guardar la transferencia:\n" + ex.getMessage());
        }
    }

    private void actualizarTodo() {
        LocalDate hoy = LocalDate.now();
        ponerValor("ingresos", registro.calcularIngresos(hoy));
        ponerValor("gastos", registro.calcularGastos(hoy));
        ponerValor("ganancia", registro.calcularGanancia(hoy));
        ponerValor("sueldo", registro.getSaldoBolsillo(RegistroTaxi.PERSONAL));
        ponerValor("mantenimiento", registro.getSaldoBolsillo(RegistroTaxi.MANTENIMIENTO));
        ponerValor("disponible", registro.getSaldoBolsillo(RegistroTaxi.OPERATIVO));
        actualizarHistorial();
        actualizarBolsillos();
        actualizarReporte();
    }

    private void ponerValor(String clave, BigDecimal valor) {
        JLabel etiqueta = valoresTarjetas.get(clave);
        if (etiqueta != null) {
            etiqueta.setText(moneda(valor));
        }
    }

    private void actualizarHistorial() {
        modeloHistorial.setRowCount(0);
        List<RegistroTaxi.Movimiento> movimientos = registro.getMovimientos();
        for (int i = movimientos.size() - 1; i >= 0; i--) {
            RegistroTaxi.Movimiento movimiento = movimientos.get(i);
            String descripcion = movimiento.descripcion;
            if (movimiento.tipo.equals("Transferencia")) {
                descripcion += " (" + moneda(movimiento.montoTransferido) + ")";
            }
            modeloHistorial.addRow(new Object[]{
                movimiento.fecha.format(FECHA),
                movimiento.tipo,
                descripcion,
                movimiento.ingreso.signum() == 0 ? "" : moneda(movimiento.ingreso),
                movimiento.gasto.signum() == 0 ? "" : moneda(movimiento.gasto)
            });
        }
    }

    private void actualizarBolsillos() {
        if (panelBolsillos == null) {
            return;
        }
        panelBolsillos.removeAll();
        for (String bolsillo : registro.getBolsillos()) {
            JPanel tarjeta = new JPanel(new BorderLayout(0, 6));
            tarjeta.setBackground(Color.WHITE);
            tarjeta.setBorder(BorderFactory.createCompoundBorder(
                    BorderFactory.createLineBorder(new Color(229, 233, 239)),
                    BorderFactory.createEmptyBorder(13, 16, 13, 16)));
            JLabel nombre = new JLabel(bolsillo);
            nombre.setForeground(new Color(104, 114, 126));
            nombre.setFont(new Font("SansSerif", Font.PLAIN, 13));
            JLabel saldo = new JLabel(moneda(registro.getSaldoBolsillo(bolsillo)));
            saldo.setForeground(TEXTO);
            saldo.setFont(new Font("SansSerif", Font.BOLD, 19));
            tarjeta.add(nombre, BorderLayout.NORTH);
            tarjeta.add(saldo, BorderLayout.CENTER);
            panelBolsillos.add(tarjeta);
        }
        panelBolsillos.revalidate();
        panelBolsillos.repaint();
    }

    private void actualizarReporte() {
        for (java.awt.Component componente : contenido.getComponents()) {
            if (componente instanceof JPanel panel
                    && panel.getClientProperty("reporte") instanceof JTextArea texto) {
                texto.setText("Resumen histórico\n\n"
                        + "Ingresos totales:  " + moneda(registro.calcularIngresosTotales()) + "\n"
                        + "Gastos totales:    " + moneda(registro.calcularGastosTotales()) + "\n"
                        + "Ganancia neta:     " + moneda(registro.calcularGananciaTotal()) + "\n\n"
                        + "Resumen de hoy (" + LocalDate.now().format(FECHA) + ")\n\n"
                        + "Ingresos:          " + moneda(registro.calcularIngresos(LocalDate.now())) + "\n"
                        + "Gastos:            " + moneda(registro.calcularGastos(LocalDate.now())) + "\n"
                        + "Ganancia neta:     " + moneda(registro.calcularGanancia(LocalDate.now())));
            }
        }
    }

    private BigDecimal leerMonto(String texto, boolean permitirCero) {
        try {
            String normalizado = texto.trim().replace(',', '.');
            if (normalizado.isEmpty()) {
                throw new NumberFormatException();
            }
            BigDecimal monto = new BigDecimal(normalizado);
            if (monto.signum() < 0 || (!permitirCero && monto.signum() == 0)) {
                throw new IllegalArgumentException(permitirCero
                        ? "Los montos no pueden ser negativos."
                        : "El monto debe ser mayor que cero.");
            }
            return monto;
        } catch (NumberFormatException ex) {
            throw new IllegalArgumentException("Ingresa un monto numérico válido.");
        }
    }

    private String moneda(BigDecimal monto) {
        return "S/ " + formatear(monto);
    }

    private String formatear(BigDecimal monto) {
        DecimalFormatSymbols simbolos = DecimalFormatSymbols.getInstance(Locale.US);
        DecimalFormat formato = new DecimalFormat("#,##0.00", simbolos);
        formato.setGroupingUsed(true);
        return formato.format(monto);
    }

    private void mostrarError(String mensaje) {
        JOptionPane.showMessageDialog(this, mensaje, "TaxiControl",
                JOptionPane.WARNING_MESSAGE);
    }

    private void mostrarMensaje(String mensaje) {
        JOptionPane.showMessageDialog(this, mensaje, "TaxiControl",
                JOptionPane.INFORMATION_MESSAGE);
    }
}
