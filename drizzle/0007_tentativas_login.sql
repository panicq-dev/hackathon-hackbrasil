-- falhas de login por chave (perfil:e-mail), compartilhadas por todas as instâncias do servidor
CREATE TABLE IF NOT EXISTS tentativas_login (
  chave text PRIMARY KEY,
  falhas integer NOT NULL,
  inicio timestamptz NOT NULL
);
