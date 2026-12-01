const CadastroUsuarios = {
  template: '#cadastro-usuarios',
  props: { perfis: { type: Array, required: true } },
  data() {
    return {
      usuarios: [], pagina: 0, temProxima: false, carregando: false, consulta: 0,
      formulario: null, salvando: false, confirmacao: '', erro: '', erroLista: ''
    };
  },
  mounted() { this.listar(0); },
  beforeUnmount() { ++this.consulta; },
  methods: {
    rotulo(perfil) { return AgroSenseAuth.roleLabels[perfil.toLowerCase()]; },
    async listar(pagina) {
      const consulta = ++this.consulta;
      this.carregando = true;
      this.erroLista = '';
      try {
        const dados = await AgroSenseAuth.get('/api/gestao/usuarios?pagina=' + pagina);
        if (consulta !== this.consulta) return;
        this.usuarios = dados.itens;
        this.temProxima = dados.temProxima;
        this.pagina = pagina;
      } catch (err) {
        if (consulta === this.consulta) this.erroLista = 'Não foi possível carregar os usuários. Atualize a lista para tentar novamente.';
      } finally {
        if (consulta === this.consulta) this.carregando = false;
      }
    },
    abrir() {
      this.formulario = { nome: '', email: '', perfil: '', senha: '' };
      this.erro = '';
      this.confirmacao = '';
      this.$nextTick(() => this.$refs.nome?.focus());
    },
    fechar(completed = false) {
      if (completed !== true && (this.salvando || !AgroDraftGuard.confirm())) return;
      this.formulario = null;
      this.$nextTick(() => this.$refs.adicionar?.focus());
    },
    async salvar() {
      if (this.salvando) return;
      this.erro = '';
      this.salvando = true;
      try {
        const usuario = await AgroSenseAuth.post('/api/gestao/usuarios', this.formulario);
        this.confirmacao = 'Cadastro de ' + usuario.nome + ' confirmado. A conta está ativa.';
        this.fechar(true);
        await this.listar(0);
      } catch (err) {
        const mensagens = {
          EMAIL_EM_USO: 'Este e-mail já está cadastrado. Informe outro e-mail.',
          PERFIL_NAO_PERMITIDO: 'Escolha um dos perfis permitidos para sua conta.',
          PERFIL_INVALIDO: 'Selecione um perfil da lista.',
          SENHA_INVALIDA: 'Informe uma senha de 15 a 128 caracteres que não contenha apenas espaços.',
          DADOS_INVALIDOS: 'Confira o nome e informe um e-mail válido, como nome@exemplo.com.'
        };
        this.erro = mensagens[err.code] || err.message;
      } finally {
        this.salvando = false;
      }
    }
  }
};
