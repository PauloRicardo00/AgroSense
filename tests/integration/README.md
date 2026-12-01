# Testes integrados locais

Use Node.js recente, Java 21 ou superior e o backend compilado. Em Windows, a partir da raiz do projeto:

```powershell
cd backend
.\mvnw.cmd -DskipTests package
cd ..
npm.cmd ci --prefix tests/integration
cd tests/integration
npx.cmd playwright install chromium
cd ../..
node tests/integration/run.mjs
```

A suíte cria seu próprio cluster PostgreSQL em work/integration-qa, na porta 55449, backend na 18099 e frontend na 15519. Não aponte para um banco existente. MQTT fica desativado. As contas e senhas no script são somente dados sintéticos desse banco isolado. Configure JAVA_HOME se necessário. O teste não precisa de React ou Tailwind e não modifica o banco de uso do AgroSense. Capturas e resultados ficam em work/integration-qa.

O pacote embedded-postgres utilizado tem a versão 19.0.0-beta.20 e reportou PostgreSQL 19.0. A execução de referência usou Windows, JDK 25 com compilação release 21 e Chromium. Valide também a versão de PostgreSQL e o JDK 21 usados em produção antes de publicar.
