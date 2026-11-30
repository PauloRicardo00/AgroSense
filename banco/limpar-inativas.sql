BEGIN;
LOCK TABLE public.maquina IN SHARE ROW EXCLUSIVE MODE;
CREATE TEMP TABLE candidatos ON COMMIT DROP AS
 SELECT id FROM public.maquina WHERE categoria IS NULL AND NOT ativa;
DO $$
DECLARE ref record;
BEGIN
 FOR ref IN
   SELECT c.conrelid::regclass AS tabela, a.attname AS coluna
   FROM pg_constraint c JOIN pg_attribute a ON a.attrelid=c.conrelid AND a.attnum=c.conkey[1]
   WHERE c.contype='f' AND c.confrelid='public.maquina'::regclass
 LOOP
   EXECUTE format('DELETE FROM candidatos c WHERE EXISTS (SELECT FROM %s t WHERE t.%I=c.id)',ref.tabela,ref.coluna);
 END LOOP;
END $$;
SELECT m.id, m.nome, m.ativa, (c.id IS NOT NULL) AS pode_remover
FROM public.maquina m LEFT JOIN candidatos c USING(id) WHERE m.categoria IS NULL ORDER BY m.id;
DELETE FROM public.maquina m USING candidatos c WHERE m.id=c.id RETURNING m.id AS removida;
COMMIT;
