# AgroSense

## Primeiro uso em outro computador Windows

1. Extraia o ZIP inteiro em uma pasta. Use Windows 10 ou 11 de 64 bits, JDK 21, Node.js LTS e PostgreSQL 18 com o serviço local na porta 5432. Se precisar instalar os programas, execute `scripts/Instalar-Requisitos.cmd` em um Windows com winget. Durante a instalação do PostgreSQL, defina a senha de postgres. Abra um terminal novo e confira com `java -version` e `node --version`.
2. Execute `scripts/Configurar-Banco.cmd` uma vez. Digite a senha de postgres e crie duas senhas diferentes de 15 a 128 caracteres. Uma pertence ao usuário de banco agrosense_demo_app e a outra ao usuário do site admin@agrosense.test. O configurador cria a base agrosense_demo, as tabelas, as permissões e 12 máquinas de demonstração. Ele interrompe a instalação se o banco ou o usuário já existir.
3. Abra `scripts/Iniciar-AgroSense.cmd` pelo Explorador de Arquivos. Na janela do backend, digite a senha que criou para agrosense_demo_app. Aguarde a mensagem “Started BackendApplication”. Na outra janela, o Node.js mostra a porta do site. Deixe as duas janelas abertas enquanto usar o sistema.
4. Abra http://localhost:5500/login.html e entre com admin@agrosense.test e a senha do site. Nos usos seguintes, repita apenas os passos 3 e 4. Para parar, pressione Ctrl+C nas janelas. O PostgreSQL roda como serviço do Windows e mantém os registros após a reinicialização.

O frontend distribui os arquivos estáticos e encaminha /api, /login e /logout ao Spring Boot na porta 8080. Abrir o HTML diretamente ou usar Live Server pula esse encaminhamento. Se a porta 5500 estiver ocupada, defina AGROSENSE_FRONT_PORT no terminal antes de iniciar e use a porta que aparecer na janela. A execução pelo Explorador mantém o sistema independente da sessão de edição. O pacote de demonstração pode incluir um JAR pronto. No clone do GitHub, o JAR não é armazenado porque excede o limite de tamanho do GitHub; nesse caso, `scripts/Rodar-Backend.ps1` compila e inicia o código usando o Maven Wrapper e precisa de JDK 21 e acesso ao repositório Maven.

## Banco existente no notebook do projeto

A base original chama-se agrosense. Para usá-la, feche pelo terminal a instância anterior do backend e do frontend e abra `scripts/Iniciar-Banco-Atual.cmd`. Digite a senha da conta de aplicação agrosense. A ferramenta `scripts/Atualizar-Banco-Existente.ps1` destina-se a instalações que já receberam as migrações 01 a 04. Ela solicita a senha de postgres, faz um backup local e aplica a migração 05 se necessário. A etapa de limpeza considera apenas máquinas inativas sem categoria e exclui das candidatas as que possuem vínculos por chave estrangeira. Examine `banco/limpar-inativas.sql` antes de reutilizá-la em outra base. Guarde os backups fora do material compartilhado.

## Classificação

Em Cadastro → Máquinas, o administrador ou o gestor pode adicionar uma categoria e selecionar a categoria de uma máquina existente na lista. A mudança mantém o número da máquina, o histórico de leituras e as ordens de serviço. Categoria não informada continua disponível para cadastro e reclassificação. Máquinas, telemetria e relatórios usam o catálogo da API. Os quatro modelos 3D acompanham suas respectivas categorias. Categorias novas ficam disponíveis mesmo sem modelo 3D próprio.

## Telemetria de demonstração

Para enviar leituras, instale o broker Eclipse Mosquitto e inicie um listener MQTT local em 127.0.0.1 na porta 1883. Com Node.js instalado, execute `npm install -g node-red` e depois `node-red`. Acesse http://localhost:1880, importe node-red/flows.json pelo menu Import e clique em Deploy. No simulador da frota, clique no botão de início. Confira o indicador conectado e a hora da última leitura no dashboard. Os fluxos utilizam os identificadores das máquinas de demonstração. Para usar somente cadastros e histórico, defina AGROSENSE_MQTT_ENABLED=false antes de iniciar.

## Arquivos e hospedagem

`frontend` contém a interface e o proxy local. `backend` contém o código Java, o modelo ONNX e as migrações SQL. `banco` contém o esquema inicial, dados sintéticos e as dependências do configurador. `node-red` contém os fluxos de simulação. `scripts` reúne os atalhos para instalação, configuração e inicialização no Windows. `scripts/THIRD-PARTY-NOTICES.md` registra as bibliotecas de terceiros incluídas. As variáveis de ambiente estão descritas em `.env.example`; as senhas são fornecidas em tempo de execução.

O pacote atende à execução local. Para hospedagem pública, sirva o frontend e os endpoints sob a mesma origem HTTPS, use um proxy reverso de produção, restrinja PostgreSQL e MQTT à rede privada e configure autenticação e TLS do broker. Configure cookie seguro, política de expiração das sessões, segredos do ambiente e backup com restauração testada. O servidor Node incluído valida hosts locais. Uma publicação pública requer configuração e validação no domínio escolhido.
