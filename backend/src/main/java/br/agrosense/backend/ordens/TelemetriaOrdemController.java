package br.agrosense.backend.ordens;

import br.agrosense.backend.LeituraDto;
import br.agrosense.backend.LeituraRepository;
import br.agrosense.backend.cadastros.CadastroService;
import br.agrosense.backend.seguranca.UsuarioAcesso;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

/** A comparação pertence à OS e passa pela mesma autorização do seu detalhe. */
@RestController
@PreAuthorize("hasAnyRole('ADMIN','GESTOR','TECNICO','OPERADOR')")
public class TelemetriaOrdemController {
    private final OrdemService ordens;
    private final CadastroService cadastros;
    private final LeituraRepository leituras;

    public TelemetriaOrdemController(OrdemService ordens, CadastroService cadastros, LeituraRepository leituras) {
        this.ordens = ordens;
        this.cadastros = cadastros;
        this.leituras = leituras;
    }

    public record Telemetria(OrdemDados.Ordem ordem, CadastroService.Maquina maquina, LeituraDto leitura) {}

    @GetMapping("/api/ordens-servico/{id}/telemetria")
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public Telemetria consultar(@PathVariable long id, @AuthenticationPrincipal UsuarioAcesso usuario) {
        var ordem = ordens.buscar(id, usuario.id());
        var maquina = cadastros.maquina(ordem.maquinaId());
        var leitura = leituras.findFirstByMachineIdAndTimestampIsNotNullOrderByTimestampDescRecebidaEmDescIdDesc(ordem.maquinaId())
                .or(() -> leituras.findFirstByMachineIdOrderByRecebidaEmDescIdDesc(ordem.maquinaId()))
                .map(LeituraDto::de).orElse(null);
        return new Telemetria(ordem, maquina, leitura);
    }
}
