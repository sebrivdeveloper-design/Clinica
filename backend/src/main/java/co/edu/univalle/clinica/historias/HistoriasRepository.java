
package co.edu.univalle.clinica.historias;

import java.sql.CallableStatement;
import java.sql.Types;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Repository;

import co.edu.univalle.clinica.error.OperacionPendienteException;
import co.edu.univalle.clinica.historias.HistoriasController.HistoriaRequest;
import co.edu.univalle.clinica.oracle.ContextoOracle;
import co.edu.univalle.clinica.seguridad.UsuarioSesion;

@Repository
public class HistoriasRepository {

    private final ContextoOracle contexto;

    public HistoriasRepository(ContextoOracle contexto) {
        this.contexto = contexto;
    }

    public Map<String, Object> registrar(UsuarioSesion u, HistoriaRequest req) {
        return contexto.ejecutar(u, con -> {
            try (CallableStatement cs = con.prepareCall(
                    "{call PKG_HISTORIA.REGISTRAR_CONSULTA(?, ?, ?, ?)}")) {

                cs.setLong(1, req.idCita());
                cs.setString(2, req.diagnostico());

                if (req.notasMedicas() == null || req.notasMedicas().isBlank()) {
                    cs.setNull(3, Types.VARCHAR);
                } else {
                    cs.setString(3, req.notasMedicas());
                }

                cs.registerOutParameter(4, Types.NUMERIC);
                cs.execute();

                Map<String, Object> resultado = new LinkedHashMap<>();
                resultado.put("idHistoria", cs.getLong(4));

                return resultado;
            }
        });
    }

    public List<Map<String, Object>> listar(UsuarioSesion u) {
        return contexto.ejecutar(u, con -> {
            throw new OperacionPendienteException("Consultar historias clínicas");
        });
    }
}
