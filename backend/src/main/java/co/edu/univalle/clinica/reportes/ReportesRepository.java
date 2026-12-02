
package co.edu.univalle.clinica.reportes;

import java.sql.CallableStatement;
import java.sql.Date;
import java.sql.Types;
import java.time.LocalDate;
import java.util.Map;

import org.springframework.stereotype.Repository;

import co.edu.univalle.clinica.oracle.ContextoOracle;
import co.edu.univalle.clinica.seguridad.UsuarioSesion;

/**
 * Integración con los procedimientos PL/SQL de reportes.
 * HU10: resumen de citas atendidas, canceladas y recetas emitidas.
 */
@Repository
public class ReportesRepository {

    private final ContextoOracle contexto;

    public ReportesRepository(ContextoOracle contexto) {
        this.contexto = contexto;
    }

    /**
     * PKG_REPORTES.PRO_RESUMEN_PERIODO(
     *   desde, hasta,
     *   OUT citasAtendidas,
     *   OUT citasCanceladas,
     *   OUT recetasEmitidas
     * )
     */
    public Map<String, Object> resumen(
            UsuarioSesion u,
            LocalDate desde,
            LocalDate hasta) {

        return contexto.ejecutar(u, con -> {
            try (CallableStatement cs = con.prepareCall(
                    "{call PKG_REPORTES.PRO_RESUMEN_PERIODO(?, ?, ?, ?, ?)}")) {

                cs.setDate(1, Date.valueOf(desde));
                cs.setDate(2, Date.valueOf(hasta));

                cs.registerOutParameter(3, Types.NUMERIC);
                cs.registerOutParameter(4, Types.NUMERIC);
                cs.registerOutParameter(5, Types.NUMERIC);

                cs.execute();

                return Map.of(
                    "citasAtendidas", cs.getInt(3),
                    "citasCanceladas", cs.getInt(4),
                    "recetasEmitidas", cs.getInt(5)
                );
            }
        });
    }
}
