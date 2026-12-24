-- DỮ LIỆU MẪU ĐỂ THỬ NGHIỆM (TÁCH BIỆT VỚI DỮ LIỆU THẬT)
-- Chỉ chạy file này trên môi trường thử nghiệm / demo, KHÔNG chạy lên dữ liệu thật nếu bạn muốn bắt đầu trắng.

INSERT INTO public.suppliers (code, name, contact_name, phone, notes)
VALUES
  ('NCC01', 'Xưởng Hạt & Dây Quảng Châu', 'Chị Linh', '0901234567', 'Chuyên dây sáp, hạt thủy tinh 2-4mm'),
  ('NCC02', 'Phụ Kiện Charm Sỉ TP.HCM', 'Anh Minh', '0907654321', 'Charm hợp kim, móc khóa, dây xích'),
  ('NCC03', 'Xưởng Bao Bì & Tag Giấy', 'Chị Thảo', '0912345678', 'Hộp kraft, túi zip, thẻ cảm ơn')
ON CONFLICT (code) DO NOTHING;

-- Vật liệu mẫu lấy từ sheet '1. Kho Nguyên Liệu'
INSERT INTO public.materials (code, name, category, size_spec, color, stock_unit, min_stock_alert, current_stock)
VALUES
  ('NLD01', 'Dây sáp #6 Cà phê (0.5mm, 10m)', 'day', '0.5mm', 'Cà phê', 'cm', 500, 1000),
  ('NLD04', 'Dây sáp Linen (1mm, 10m)', 'day', '1mm', 'Linen', 'cm', 500, 1000),
  ('NLD05', 'Dây sáp Macaron blue (034) (1mm, 10m)', 'day', '1mm', 'Xanh Macaron', 'cm', 500, 1000),
  ('NLD07', 'Dây sáp Xanh hải quân (105) (1mm, 10m)', 'day', '1mm', 'Xanh hải quân', 'cm', 500, 1000),
  ('NLH03', 'Hạt gạo thủy tinh trắng đục 2mm', 'hat', '2mm', 'Trắng đục', 'hạt', 100, 500),
  ('NLH04', 'Hạt ngôi sao 5 cánh bạc St.kunkka (#17, 7*7mm)', 'hat', '7x7mm', 'Bạc', 'hạt', 30, 100),
  ('NLH07', 'Hạt thủy tinh tròn trắng 4.5mm (Trắng-17)', 'hat', '4.5mm', 'Trắng', 'hạt', 20, 50),
  ('NLH08', 'Hạt thủy tinh xanh nhạt 4mm', 'hat', '4mm', 'Xanh nhạt', 'hạt', 50, 200),
  ('NLH09', 'Hạt thủy tinh xanh đậm 3mm', 'hat', '3mm', 'Xanh đậm', 'hạt', 100, 500),
  ('NLH11', 'Hạt xỏ lỗ Sô cô la 3mm', 'hat', '3mm', 'Sô cô la', 'hạt', 50, 150),
  ('NLC01', 'Charm hợp kim kẽm mạ điện 01 Sao', 'charm', '10mm', 'Bạc', 'cái', 5, 20),
  ('PK01', 'Móc khóa vòng', 'phu_kien', '12mm', 'Bạc', 'cái', 10, 20),
  ('BB01', 'Hộp & Tag giấy kraft vòng tay', 'bao_bi', '9x9cm', 'Kraft', 'bộ', 20, 50)
ON CONFLICT (code) DO NOTHING;

-- Giá vốn bình quân tương ứng (chỉ Chủ xem được nhờ RLS)
INSERT INTO public.material_costs (material_id, avg_cost, last_import_price)
SELECT id,
  CASE code
    WHEN 'NLD01' THEN 11.9700
    WHEN 'NLD04' THEN 11.7010
    WHEN 'NLD05' THEN 11.7010
    WHEN 'NLD07' THEN 10.9250
    WHEN 'NLH03' THEN 21.3680
    WHEN 'NLH04' THEN 192.8500
    WHEN 'NLH07' THEN 280.4000
    WHEN 'NLH08' THEN 96.6000
    WHEN 'NLH09' THEN 26.3560
    WHEN 'NLH11' THEN 87.9667
    WHEN 'NLC01' THEN 2493.7500
    WHEN 'PK01' THEN 1200.0000
    WHEN 'BB01' THEN 8000.0000
    ELSE 0
  END,
  CASE code
    WHEN 'NLD01' THEN 11.9700
    WHEN 'NLD04' THEN 11.7010
    WHEN 'NLD05' THEN 11.7010
    WHEN 'NLD07' THEN 10.9250
    WHEN 'NLH03' THEN 21.3680
    WHEN 'NLH04' THEN 192.8500
    WHEN 'NLH07' THEN 280.4000
    WHEN 'NLH08' THEN 96.6000
    WHEN 'NLH09' THEN 26.3560
    WHEN 'NLH11' THEN 87.9667
    WHEN 'NLC01' THEN 2493.7500
    WHEN 'PK01' THEN 1200.0000
    WHEN 'BB01' THEN 8000.0000
    ELSE 0
  END
FROM public.materials
ON CONFLICT (material_id) DO NOTHING;
