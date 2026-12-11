# Trama: corte das fontes legadas

O aplicativo mantém a rota pública da agenda, o cadastro e a edição pela comunidade. Este patch desativa dois endpoints (HTTP 410), retira o cron da sincronização antiga e remove das telas a configuração dessas fontes. Não apaga migrations nem dados legados. O domínio publicado deve continuar na versão anterior até testar a aplicação com um banco novo e o radar habilitado. Não associar este patch a um banco de produção que pertença a outro aplicativo.
