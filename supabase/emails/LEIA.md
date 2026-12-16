# E-mails do login

> 16/12/2026: a confirmação de e-mail foi DESLIGADA (Sign In / Providers → Confirm email).
> O cadastro entra direto. Hoje só o e-mail de "esqueci a senha" sai — o SMTP próprio
> continua valendo para ele não chegar como "Supabase". Religar a confirmação = usar o
> `confirmar-cadastro.html` de novo.

Os e-mails de confirmação de cadastro e de senha saem do Supabase. Sem configuração,

chegam como **"Supabase Auth" <noreply@mail.app.supabase.io>**, com texto em inglês, e o
plano grátis manda só **2 por hora** — no lançamento, o terceiro cadastro da hora fica
sem e-mail.

Dois ajustes no painel do Supabase (projeto `hnelwggxwjlzpsfsjayi`, conta "Emanuel Silva 03"):

1. **Remetente** — Authentication → Emails → SMTP Settings → ligar "Custom SMTP".
   Remetente "ManuFlow". Isso também acaba com o limite de 2 por hora.
   Caminho mais curto, grátis e sem mexer em DNS: o Gmail `manuflow.contato@gmail.com`.
   Ligar a verificação em 2 etapas na conta Google, gerar uma "Senha de app"
   (myaccount.google.com/apppasswords) e preencher: host `smtp.gmail.com`, porta `465`,
   usuário = o e-mail, senha = a senha de app, sender email = o e-mail, sender name
   `ManuFlow`. Teto do Gmail: ~500 por dia.
   Para sair como `nao-responda@manuflow.site`: Resend (grátis até 3.000/mês), que pede
   registros DNS no domínio.
2. **Texto** — Authentication → Emails → Templates: colar `confirmar-cadastro.html` em
   "Confirm sign up" e `redefinir-senha.html` em "Reset password" (assunto na 1ª linha
   de cada arquivo).

Este arquivo é a fonte: mudou o texto, mudar aqui e colar de novo no painel.
