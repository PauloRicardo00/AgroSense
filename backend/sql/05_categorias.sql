BEGIN;
CREATE TABLE public.categoria_maquina (
 chave varchar(48) PRIMARY KEY, nome varchar(80) NOT NULL, plural varchar(80) NOT NULL
);
CREATE UNIQUE INDEX categoria_nome_unico ON public.categoria_maquina (lower(nome));
INSERT INTO public.categoria_maquina VALUES
 ('colheitadeira','Colheitadeira','Colheitadeiras'),('trator','Trator','Tratores'),
 ('plantadeira','Plantadeira','Plantadeiras'),('semeadora','Semeadora','Semeadoras');
ALTER TABLE public.maquina ADD COLUMN categoria varchar(48) REFERENCES public.categoria_maquina(chave);
UPDATE public.maquina m SET categoria=c.chave FROM public.categoria_maquina c
 WHERE split_part(lower(trim(m.nome)),' ',1)=c.chave;
GRANT SELECT,INSERT ON public.categoria_maquina TO agrosense;
COMMIT;
