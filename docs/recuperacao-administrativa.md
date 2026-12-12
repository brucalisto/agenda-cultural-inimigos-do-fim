# Recuperação administrativa por código

Depois de publicar o formulário e conferir a política de acesso, altere apenas o
template **Reset password** em Authentication → Email do projeto de produção.
A mensagem não deve conter `{{ .ConfirmationURL }}`: filtros de e-mail podem
abrir automaticamente links que consumiriam o mesmo código.

Assunto: Código para redefinir a senha do Trama

```html
<p>Seu código de recuperação do Trama é: <strong>{{ .Token }}</strong>.</p>
<p>Digite esse código na tela de recuperação em que fez o pedido. Não compartilhe o código.</p>
<p>Se você não pediu a recuperação, ignore esta mensagem.</p>
```

O Supabase verifica e limita as tentativas do código. A aplicação confere o
e-mail e o papel de administradora antes de abrir uma sessão curta que permite
somente definir a senha. O código deve ser digitado na tela do Trama, nunca
enviado ao suporte. O caminho antigo continua disponível para sessões iniciadas
antes da troca de template.
