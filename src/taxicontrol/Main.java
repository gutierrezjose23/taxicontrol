package taxicontrol;

import java.io.IOException;
import javax.swing.JOptionPane;
import javax.swing.SwingUtilities;
import javax.swing.UIManager;
import javax.swing.UnsupportedLookAndFeelException;

public class Main {

    public static void main(String[] args) {
        SwingUtilities.invokeLater(() -> {
            try {
                UIManager.setLookAndFeel(UIManager.getSystemLookAndFeelClassName());
                RegistroTaxi registro = new RegistroTaxi();
                new VentanaPrincipal(registro).setVisible(true);
            } catch (IOException ex) {
                JOptionPane.showMessageDialog(null,
                        "No se pudieron cargar los datos de TaxiControl:\n" + ex.getMessage(),
                        "Error al iniciar", JOptionPane.ERROR_MESSAGE);
            } catch (ReflectiveOperationException | UnsupportedLookAndFeelException ex) {
                JOptionPane.showMessageDialog(null,
                        "No se pudo configurar la apariencia de la aplicación:\n"
                        + ex.getMessage(),
                        "Error al iniciar", JOptionPane.ERROR_MESSAGE);
            }
        });
    }
}
