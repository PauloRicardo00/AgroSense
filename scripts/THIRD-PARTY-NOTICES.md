Componentes de terceiros

PostgreSQL 18.6: instalador x64 da EnterpriseDB em instaladores. Origem:
https://www.postgresql.org/download/windows/

Microsoft Visual C++ Redistributable x64: instalador opcional usado caso
o Windows nao tenha as bibliotecas de execucao. Origem:
https://learn.microsoft.com/pt-br/cpp/windows/latest-supported-vc-redist

Node.js 26.13.0: binario x64 e LICENSE na pasta runtime/node. Origem:
https://nodejs.org/dist/v26.13.0/

Node-RED 5.0.7 e dependencias npm: licencas nos diretorios dos pacotes
em node-red/runtime. Origem: https://github.com/node-red/node-red

Eclipse Mosquitto: binarios do instalador oficial, avisos e licencas em
mosquitto/runtime. Origem: https://mosquitto.org/download/
Codigo-fonte: https://github.com/eclipse-mosquitto/mosquitto

Microsoft Build of OpenJDK 21: imagem local gerada com jlink. Informacoes
de versao em runtime/java/release; licencas em runtime/java/legal.
Origem: https://learn.microsoft.com/java/openjdk/download
Codigo-fonte: https://github.com/microsoft/openjdk

Dependencias do backend: declaradas em backend/pom.xml. Os JARs carregados
pelo executavel Spring Boot preservam seus arquivos META-INF de origem.

Bibliotecas do frontend: arquivos e avisos em frontend/vendor.
