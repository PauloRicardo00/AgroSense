# AgroSense

Plataforma de **monitoramento preditivo de máquinas agrícolas**. O sistema recebe leituras de sensores por MQTT, calcula um score de falha com um modelo de aprendizado de máquina e gera alertas, histórico e ordens de serviço de manutenção em um painel web. O score não é uma probabilidade calibrada nem um diagnóstico de componente.

Projeto Integrador Interdisciplinar 2 — CST em Análise e Desenvolvimento de Sistemas, SENAI Ribeirão Preto.

## Visão geral

- **Telemetria em tempo real:** leituras recebidas via MQTT e salvas no PostgreSQL.
- **Previsão de falhas:** modelo Random Forest treinado em Python, exportado para ONNX e executado no backend com ONNX Runtime. Treinado com a base AI4I 2020 (Matzka).
- **Alertas:** gerados a partir da previsão, com reconhecimento pelo usuário.
- **Ordens de serviço:** fluxo de manutenção com status, histórico e técnicos habilitados por setor.
- **Cadastros:** máquinas, setores, categorias e usuários.
- **Painel web:** gráficos, resumo da frota e modelos 3D por categoria de máquina.
- **Acesso por perfil:** `OPERADOR`, `TECNICO`, `GESTOR` e `ADMIN`.

## Arquitetura

```
Node-RED (simulador) ──► Mosquitto (MQTT) ──► Backend Spring Boot ──► PostgreSQL
                                                │      ▲
                                      ONNX Runtime     │ /api
                                    (modelo de falhas) │
                                                  Frontend (Node.js)
                                                  navegador em :5500
```

O frontend serve os arquivos estáticos e encaminha `/api`, `/login` e `/logout` ao backend na porta 8080.

## Tecnologias

| Camada | Tecnologia |
| --- | --- |
| Backend | Java 21, Spring Boot 4.1 (Web MVC, Security, JDBC, Data JPA/Hibernate) |
| Banco de dados | PostgreSQL 18 |
| Mensageria | MQTT (Eclipse Mosquitto), cliente Eclipse Paho |
| Modelo de IA | Random Forest (Python), ONNX Runtime 1.23 |
| Simulação | Node-RED |
| Frontend | HTML, CSS, JavaScript, Vue 3, ECharts, Three.js |

## Estrutura do repositório

```
AgroSense/
├── backend/    Código Java, modelo ONNX (backend/modelo) e migrações SQL (backend/sql)
├── banco/      Esquema inicial, dados de demonstração e configurador do banco
├── frontend/   Interface web e servidor local com proxy
├── node-red/   Fluxos do simulador de telemetria (flows.json)
├── scripts/    Atalhos Windows de instalação, configuração e inicialização
└── .env.example  Referência das variáveis de ambiente
```

## Como executar (Windows)

### Requisitos

- Windows 10 ou 11 de 64 bits
- JDK 21
- Node.js LTS
- PostgreSQL 18 com o serviço local na porta 5432 (defina a senha do usuário `postgres` durante a instalação)

Para instalar os requisitos automaticamente em um Windows com winget, execute `scripts/Instalar-Requisitos.cmd`. Depois, abra um terminal novo e confira com `java -version` e `node --version`.

### Primeiro uso

1. **Configure o banco (uma vez).** Execute `scripts/Configurar-Banco.cmd`. Informe a senha do `postgres` e crie duas senhas diferentes, de 15 a 128 caracteres: uma para o usuário de banco `agrosense_demo_app` e outra para o usuário do site `admin@agrosense.test`. O configurador cria a base `agrosense_demo`, as tabelas, as permissões e 12 máquinas de demonstração. Ele interrompe a instalação se o banco ou o usuário já existir.
2. **Inicie o sistema.** Abra `scripts/Iniciar-AgroSense.cmd` pelo Explorador de Arquivos. Na janela do backend, digite a senha de `agrosense_demo_app` e aguarde a mensagem `Started BackendApplication`. A outra janela é o frontend e mostra a porta do site. Mantenha as duas abertas durante o uso.
3. **Acesse.** Abra <http://localhost:5500/login.html> e entre com `admin@agrosense.test` e a senha do site.

Nos usos seguintes, repita apenas os passos 2 e 3. Para parar, pressione `Ctrl+C` nas duas janelas. O PostgreSQL roda como serviço do Windows e mantém os dados após reiniciar o computador.

> **Atenção:** abra o sistema pelo endereço do frontend (porta 5500). Abrir o HTML direto no navegador ou usar o Live Server pula o encaminhamento da API e o login não funciona.

### Observações sobre o backend

- No clone do GitHub o JAR do backend não é armazenado, pois excede o limite de tamanho do GitHub. Nesse caso, `scripts/Rodar-Backend.ps1` compila e inicia o código com o Maven Wrapper (precisa de JDK 21 e acesso ao repositório Maven).
- Se a porta 5500 estiver ocupada, defina `AGROSENSE_FRONT_PORT` no terminal antes de iniciar e use a porta exibida na janela do frontend.

## Telemetria de demonstração

Para ver leituras chegando ao painel:

1. Instale o **Eclipse Mosquitto** e inicie um listener local em `127.0.0.1`, porta `1883`.
2. Instale e inicie o Node-RED:
   ```bash
   npm install -g node-red
   node-red
   ```
3. Acesse <http://localhost:1880>, importe `node-red/flows.json` pelo menu **Import** e clique em **Deploy**.
4. No simulador da frota, clique no botão de início.
5. No dashboard, confira o indicador **conectado** e a hora da última leitura.

Os fluxos usam os identificadores das máquinas de demonstração. Para usar apenas cadastros e histórico, sem MQTT, defina `AGROSENSE_MQTT_ENABLED=false` antes de iniciar o backend.

## Variáveis de ambiente

Os scripts Windows já definem os valores locais. O arquivo `.env.example` serve apenas como referência e **não é carregado automaticamente**.

| Variável | Padrão | Descrição |
| --- | --- | --- |
| `AGROSENSE_DB_URL` | `jdbc:postgresql://localhost:5432/agrosense` | URL JDBC do banco |
| `AGROSENSE_DB_USER` | `agrosense` | Usuário do banco |
| `AGROSENSE_DB_PASSWORD` | — | Senha do banco, solicitada ao iniciar o backend |
| `AGROSENSE_FRONT_PORT` | `5500` | Porta do frontend |
| `AGROSENSE_BACKEND_URL` | `http://127.0.0.1:8080` | Endereço do backend usado pelo proxy |
| `AGROSENSE_FRONTEND_ORIGINS` | — | Origens permitidas pelo backend |
| `AGROSENSE_MQTT_ENABLED` | `true` | Liga ou desliga o consumo de MQTT |
| `AGROSENSE_MQTT_BROKER` | `tcp://127.0.0.1:1883` | Endereço do broker MQTT |
| `AGROSENSE_MQTT_TOPIC` | `planta/maquina1/dados` | Tópico das leituras |
| `AGROSENSE_COOKIE_SECURE` | `false` | Cookie de sessão apenas via HTTPS (use `true` em produção) |
| `AGROSENSE_MODELO_PASTA` | `./modelo` | Pasta do modelo ONNX |

## API

Principais grupos de endpoints do backend. A maioria exige sessão autenticada. `GET /login`, `POST /login` e `GET /api/auth/csrf` podem ser acessados antes do login. As rotas `/api/admin/usuarios` exigem perfil `ADMIN`.

| Grupo | Rotas | Descrição |
| --- | --- | --- |
| Autenticação | `/api/auth/csrf`, `/api/auth/me`, `/login`, `/logout` | Sessão e token CSRF |
| Leituras | `/api/leituras`, `/api/leituras/historico`, `/api/leituras/resumo` | Telemetria e histórico |
| Máquinas | `/api/maquinas`, `/api/categorias`, `/api/setores` | Cadastros e classificação |
| Alertas | `/api/alertas` | Consulta e reconhecimento |
| Ordens de serviço | `/api/ordens-servico` | Abertura, status e histórico |
| Usuários | `/api/admin/usuarios` | Administração de usuários |
| Cadastro de usuários | `/api/gestao/usuarios` | Cadastro e listagem por Gestor ou Administrador |

## Modelo de previsão de falhas

- **Algoritmo:** Random Forest, treinado em Python com a base AI4I 2020.
- **Execução:** exportado para ONNX (`backend/modelo/agrosense_model.onnx`) e executado no backend via ONNX Runtime.
- **Entrada:** 11 variáveis por leitura (tipo da máquina, temperaturas, velocidade de rotação, entre outras). A ordem exata está em `backend/modelo/modelo_info.json`.
- **Saída:** classe prevista (`label`) e scores por classe (`probabilities`). O score de falha não é calibrado como probabilidade.
- **Versão atual:** `agrosense-v4`.

Aqui, "IA" significa modelo de aprendizado de máquina, não um chatbot.

## Segurança

- Senhas armazenadas com hash Argon2id e sessão por cookie `HttpOnly` com `SameSite=Lax`.
- Proteção CSRF e limite de tentativas de login.
- Backend escutando apenas em `127.0.0.1`.
- Senhas nunca ficam em arquivos do repositório; são informadas em tempo de execução.

## Banco de dados

- `banco/01_schema.sql`, `02_ordens_servico.sql` e `03_dados_demo.sql`: esquema inicial, ordens de serviço e dados sintéticos.
- `backend/sql/01` a `05`: migrações (permissões, fluxo de manutenção, prioridades, cadastro e categorias).

### Usando o banco existente do notebook do projeto

A base original chama-se `agrosense`. Para usá-la:

1. Feche pelo terminal as instâncias anteriores do backend e do frontend.
2. Abra `scripts/Iniciar-Banco-Atual.cmd` e digite a senha da conta de aplicação `agrosense`.

O script `scripts/Atualizar-Banco-Existente.ps1` é destinado a instalações que já receberam as migrações 01 a 04: ele pede a senha do `postgres`, faz um backup local e aplica a migração 05 se necessário. A etapa de limpeza considera apenas máquinas inativas sem categoria e exclui as que possuem vínculos por chave estrangeira. Leia `banco/limpar-inativas.sql` antes de reutilizá-la em outra base e guarde os backups fora do material compartilhado.

## Classificação de máquinas

Em **Cadastro → Máquinas**, o administrador ou o gestor pode criar categorias e atribuir uma categoria a uma máquina existente. A mudança preserva o número da máquina, o histórico de leituras e as ordens de serviço. Os quatro modelos 3D acompanham suas categorias; categorias novas funcionam mesmo sem modelo 3D próprio.

Em **Cadastro → Usuários → Adicionar usuário**, o Gestor pode cadastrar Operadores de Máquina e Técnicos de Manutenção. O Administrador pode cadastrar qualquer perfil. Informe nome, e-mail e uma senha de 15 a 128 caracteres. Ao salvar, a conta fica ativa e já pode entrar no sistema.

## Hospedagem pública

O pacote foi pensado para execução local. Para publicar na internet:

- sirva frontend e API sob a mesma origem HTTPS, com um proxy reverso de produção;
- restrinja PostgreSQL e MQTT à rede privada e configure autenticação e TLS no broker;
- ative cookie seguro (`AGROSENSE_COOKIE_SECURE=true`) e defina uma política de expiração de sessões;
- mantenha segredos no ambiente e teste a restauração de backups.

O servidor Node incluído valida apenas hosts locais; uma publicação pública exige configuração e validação no domínio escolhido.

## Componentes de terceiros

As bibliotecas e ferramentas de terceiros incluídas estão listadas em [`scripts/THIRD-PARTY-NOTICES.md`](scripts/THIRD-PARTY-NOTICES.md).

## Autores

Equipe do Projeto Integrador Interdisciplinar 2 — SENAI Ribeirão Preto: Paulo, Samara, Gustavo e Louize. Os perfis que contribuíram com o código estão na [página de contribuidores do GitHub](https://github.com/PauloRicardo00/AgroSense/graphs/contributors).

Orientação: Prof. MSc. Gustavo Martins Nunes Avellar.
