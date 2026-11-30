INSERT INTO public.setor(nome,descricao)
VALUES ('Simulacao','Setor com maquinas ficticias do pacote de demonstracao');
INSERT INTO public.maquina(id,setor_id,nome,descricao)
SELECT v.id, s.id, v.nome, 'Cadastro sintetico do AgroSense'
FROM public.setor s CROSS JOIN (VALUES
('COLHEITA-01','Colheitadeira 01'),
('COLHEITA-02','Colheitadeira 02'),
('COLHEITA-03','Colheitadeira 03'),
('PLANTADEIRA-01','Plantadeira 01'),
('PLANTADEIRA-02','Plantadeira 02'),
('PLANTADEIRA-03','Plantadeira 03'),
('SEMEADORA-01','Semeadora 01'),
('SEMEADORA-02','Semeadora 02'),
('SEMEADORA-03','Semeadora 03'),
('TRATOR-01','Trator 01'),
('TRATOR-02','Trator 02'),
('TRATOR-03','Trator 03')
) v(id,nome) WHERE s.nome='Simulacao';
