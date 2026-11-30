package br.agrosense.backend.usuarios;

import br.agrosense.backend.seguranca.UsuarioAcesso;
import br.agrosense.backend.usuarios.UsuarioController.NovoUsuario;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/gestao/usuarios")
@PreAuthorize("hasAnyRole('ADMIN','GESTOR')")
public class CadastroUsuarioController {
    private final UsuarioService service;

    public CadastroUsuarioController(UsuarioService service) { this.service = service; }

    @GetMapping
    public UsuarioService.ListaCadastro listar(@AuthenticationPrincipal UsuarioAcesso ator,
                                              @RequestParam(defaultValue = "0") int pagina) {
        return service.listarCadastro(ator.perfil(), pagina);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public UsuarioDados criar(@AuthenticationPrincipal UsuarioAcesso ator, @RequestBody NovoUsuario dados) {
        return service.criar(ator.id(), dados.nome(), dados.email(), dados.perfil(), dados.senha());
    }
}
