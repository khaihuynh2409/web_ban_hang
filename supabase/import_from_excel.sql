-- DỮ LIỆU NHẬP TỪ FILE "đứa con tinh thần_sửa.xlsx"
-- Chạy file này trong Supabase -> SQL Editor để nạp toàn bộ nguyên liệu, sản phẩm và công thức từ file Excel của bạn.

-- 1. Nguyên liệu (38 mã)
INSERT INTO public.materials (code, name, category, stock_unit, min_stock_alert, current_stock)
VALUES ('NLD01', 'Dây sáp #6 Cà phê (0.5mm, 10m)', 'day', 'cm', 10, 940)
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category, stock_unit = EXCLUDED.stock_unit, current_stock = EXCLUDED.current_stock;
INSERT INTO public.material_costs (material_id, avg_cost, last_import_price)
SELECT id, 11.9700, 11.9700 FROM public.materials WHERE code = 'NLD01'
ON CONFLICT (material_id) DO UPDATE SET avg_cost = EXCLUDED.avg_cost, last_import_price = EXCLUDED.last_import_price;

INSERT INTO public.materials (code, name, category, stock_unit, min_stock_alert, current_stock)
VALUES ('NLD02', 'Dây sáp Burgundy (009) (1mm, 10m)', 'day', 'cm', 10, 1000)
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category, stock_unit = EXCLUDED.stock_unit, current_stock = EXCLUDED.current_stock;
INSERT INTO public.material_costs (material_id, avg_cost, last_import_price)
SELECT id, 8.4530, 8.4530 FROM public.materials WHERE code = 'NLD02'
ON CONFLICT (material_id) DO UPDATE SET avg_cost = EXCLUDED.avg_cost, last_import_price = EXCLUDED.last_import_price;

INSERT INTO public.materials (code, name, category, stock_unit, min_stock_alert, current_stock)
VALUES ('NLD03', 'Dây sáp tím nhạt (010) (1mm, 10m)', 'day', 'cm', 10, 1000)
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category, stock_unit = EXCLUDED.stock_unit, current_stock = EXCLUDED.current_stock;
INSERT INTO public.material_costs (material_id, avg_cost, last_import_price)
SELECT id, 11.7010, 11.7010 FROM public.materials WHERE code = 'NLD03'
ON CONFLICT (material_id) DO UPDATE SET avg_cost = EXCLUDED.avg_cost, last_import_price = EXCLUDED.last_import_price;

INSERT INTO public.materials (code, name, category, stock_unit, min_stock_alert, current_stock)
VALUES ('NLD04', 'Dây sáp Linen (1mm, 10m)', 'day', 'cm', 10, 1000)
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category, stock_unit = EXCLUDED.stock_unit, current_stock = EXCLUDED.current_stock;
INSERT INTO public.material_costs (material_id, avg_cost, last_import_price)
SELECT id, 11.7010, 11.7010 FROM public.materials WHERE code = 'NLD04'
ON CONFLICT (material_id) DO UPDATE SET avg_cost = EXCLUDED.avg_cost, last_import_price = EXCLUDED.last_import_price;

INSERT INTO public.materials (code, name, category, stock_unit, min_stock_alert, current_stock)
VALUES ('NLD05', 'Dây sáp Macaron blue (034) (1mm, 10m)', 'day', 'cm', 10, 1000)
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category, stock_unit = EXCLUDED.stock_unit, current_stock = EXCLUDED.current_stock;
INSERT INTO public.material_costs (material_id, avg_cost, last_import_price)
SELECT id, 11.7010, 11.7010 FROM public.materials WHERE code = 'NLD05'
ON CONFLICT (material_id) DO UPDATE SET avg_cost = EXCLUDED.avg_cost, last_import_price = EXCLUDED.last_import_price;

INSERT INTO public.materials (code, name, category, stock_unit, min_stock_alert, current_stock)
VALUES ('NLD06', 'Dây sáp tím đậm (012) (1mm, 10m)', 'day', 'cm', 10, 1000)
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category, stock_unit = EXCLUDED.stock_unit, current_stock = EXCLUDED.current_stock;
INSERT INTO public.material_costs (material_id, avg_cost, last_import_price)
SELECT id, 11.7010, 11.7010 FROM public.materials WHERE code = 'NLD06'
ON CONFLICT (material_id) DO UPDATE SET avg_cost = EXCLUDED.avg_cost, last_import_price = EXCLUDED.last_import_price;

INSERT INTO public.materials (code, name, category, stock_unit, min_stock_alert, current_stock)
VALUES ('NLD07', 'Dây sáp Xanh hải quân (105) (1mm, 10m)', 'day', 'cm', 10, 1000)
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category, stock_unit = EXCLUDED.stock_unit, current_stock = EXCLUDED.current_stock;
INSERT INTO public.material_costs (material_id, avg_cost, last_import_price)
SELECT id, 10.9250, 10.9250 FROM public.materials WHERE code = 'NLD07'
ON CONFLICT (material_id) DO UPDATE SET avg_cost = EXCLUDED.avg_cost, last_import_price = EXCLUDED.last_import_price;

INSERT INTO public.materials (code, name, category, stock_unit, min_stock_alert, current_stock)
VALUES ('NLD08', 'Dây sáp dẹt F3001 - Hồng phấn (0.8mm, 10m)', 'day', 'cm', 10, 1000)
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category, stock_unit = EXCLUDED.stock_unit, current_stock = EXCLUDED.current_stock;
INSERT INTO public.material_costs (material_id, avg_cost, last_import_price)
SELECT id, 8.4530, 8.4530 FROM public.materials WHERE code = 'NLD08'
ON CONFLICT (material_id) DO UPDATE SET avg_cost = EXCLUDED.avg_cost, last_import_price = EXCLUDED.last_import_price;

INSERT INTO public.materials (code, name, category, stock_unit, min_stock_alert, current_stock)
VALUES ('NLD09', 'Dây sáp dẹt F3032 - Xanh dương (0.8mm, 10m)', 'day', 'cm', 10, 1000)
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category, stock_unit = EXCLUDED.stock_unit, current_stock = EXCLUDED.current_stock;
INSERT INTO public.material_costs (material_id, avg_cost, last_import_price)
SELECT id, 13.5490, 13.5490 FROM public.materials WHERE code = 'NLD09'
ON CONFLICT (material_id) DO UPDATE SET avg_cost = EXCLUDED.avg_cost, last_import_price = EXCLUDED.last_import_price;

INSERT INTO public.materials (code, name, category, stock_unit, min_stock_alert, current_stock)
VALUES ('NLD10', 'Dây sáp cũ (105) (1mm, 10m)', 'day', 'cm', 10, 880)
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category, stock_unit = EXCLUDED.stock_unit, current_stock = EXCLUDED.current_stock;
INSERT INTO public.material_costs (material_id, avg_cost, last_import_price)
SELECT id, 12.0000, 12.0000 FROM public.materials WHERE code = 'NLD10'
ON CONFLICT (material_id) DO UPDATE SET avg_cost = EXCLUDED.avg_cost, last_import_price = EXCLUDED.last_import_price;

INSERT INTO public.materials (code, name, category, stock_unit, min_stock_alert, current_stock)
VALUES ('NLH01', 'Hạt gạo thủy tinh 3mm 03, gói 10g', 'hat', 'gói', 10, 500)
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category, stock_unit = EXCLUDED.stock_unit, current_stock = EXCLUDED.current_stock;
INSERT INTO public.material_costs (material_id, avg_cost, last_import_price)
SELECT id, 30.3960, 30.3960 FROM public.materials WHERE code = 'NLH01'
ON CONFLICT (material_id) DO UPDATE SET avg_cost = EXCLUDED.avg_cost, last_import_price = EXCLUDED.last_import_price;

INSERT INTO public.materials (code, name, category, stock_unit, min_stock_alert, current_stock)
VALUES ('NLH02', 'Hạt gạo thủy tinh Gold Gd561 (2mm)', 'hat', 'hạt', 10, 1800)
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category, stock_unit = EXCLUDED.stock_unit, current_stock = EXCLUDED.current_stock;
INSERT INTO public.material_costs (material_id, avg_cost, last_import_price)
SELECT id, 15.5117, 15.5117 FROM public.materials WHERE code = 'NLH02'
ON CONFLICT (material_id) DO UPDATE SET avg_cost = EXCLUDED.avg_cost, last_import_price = EXCLUDED.last_import_price;

INSERT INTO public.materials (code, name, category, stock_unit, min_stock_alert, current_stock)
VALUES ('NLH03', 'Hạt gạo thủy tinh trắng đục 2mm', 'hat', 'hạt', 10, 500)
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category, stock_unit = EXCLUDED.stock_unit, current_stock = EXCLUDED.current_stock;
INSERT INTO public.material_costs (material_id, avg_cost, last_import_price)
SELECT id, 21.3680, 21.3680 FROM public.materials WHERE code = 'NLH03'
ON CONFLICT (material_id) DO UPDATE SET avg_cost = EXCLUDED.avg_cost, last_import_price = EXCLUDED.last_import_price;

INSERT INTO public.materials (code, name, category, stock_unit, min_stock_alert, current_stock)
VALUES ('NLH04', 'Hạt ngôi sao 5 cánh bạc St.kunkka (#17, 7*7mm)', 'hat', 'hạt', 10, 99)
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category, stock_unit = EXCLUDED.stock_unit, current_stock = EXCLUDED.current_stock;
INSERT INTO public.material_costs (material_id, avg_cost, last_import_price)
SELECT id, 192.8500, 192.8500 FROM public.materials WHERE code = 'NLH04'
ON CONFLICT (material_id) DO UPDATE SET avg_cost = EXCLUDED.avg_cost, last_import_price = EXCLUDED.last_import_price;

INSERT INTO public.materials (code, name, category, stock_unit, min_stock_alert, current_stock)
VALUES ('NLH04B', 'Hạt ngọc bích giả hỗn hợp 6mm 13', 'hat', 'hạt', 10, 30)
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category, stock_unit = EXCLUDED.stock_unit, current_stock = EXCLUDED.current_stock;
INSERT INTO public.material_costs (material_id, avg_cost, last_import_price)
SELECT id, 460.6333, 460.6333 FROM public.materials WHERE code = 'NLH04B'
ON CONFLICT (material_id) DO UPDATE SET avg_cost = EXCLUDED.avg_cost, last_import_price = EXCLUDED.last_import_price;

INSERT INTO public.materials (code, name, category, stock_unit, min_stock_alert, current_stock)
VALUES ('NLH05', 'Hạt ngọc trai bầu dục ABS trắng bột (4*6mm)', 'hat', 'hạt', 10, 25)
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category, stock_unit = EXCLUDED.stock_unit, current_stock = EXCLUDED.current_stock;
INSERT INTO public.material_costs (material_id, avg_cost, last_import_price)
SELECT id, 464.0000, 464.0000 FROM public.materials WHERE code = 'NLH05'
ON CONFLICT (material_id) DO UPDATE SET avg_cost = EXCLUDED.avg_cost, last_import_price = EXCLUDED.last_import_price;

INSERT INTO public.materials (code, name, category, stock_unit, min_stock_alert, current_stock)
VALUES ('NLH06', 'Hạt thủy tinh 3*4.5mm (#18 Trộn ngẫu nhiên)', 'hat', 'hạt', 10, 100)
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category, stock_unit = EXCLUDED.stock_unit, current_stock = EXCLUDED.current_stock;
INSERT INTO public.material_costs (material_id, avg_cost, last_import_price)
SELECT id, 305.1300, 305.1300 FROM public.materials WHERE code = 'NLH06'
ON CONFLICT (material_id) DO UPDATE SET avg_cost = EXCLUDED.avg_cost, last_import_price = EXCLUDED.last_import_price;

INSERT INTO public.materials (code, name, category, stock_unit, min_stock_alert, current_stock)
VALUES ('NLH07', 'Hạt thủy tinh tròn trắng 4.5mm (Trắng-17)', 'hat', 'hạt', 10, 50)
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category, stock_unit = EXCLUDED.stock_unit, current_stock = EXCLUDED.current_stock;
INSERT INTO public.material_costs (material_id, avg_cost, last_import_price)
SELECT id, 280.4000, 280.4000 FROM public.materials WHERE code = 'NLH07'
ON CONFLICT (material_id) DO UPDATE SET avg_cost = EXCLUDED.avg_cost, last_import_price = EXCLUDED.last_import_price;

INSERT INTO public.materials (code, name, category, stock_unit, min_stock_alert, current_stock)
VALUES ('NLH08', 'Hạt thủy tinh xanh nhạt 4mm (13#浅绿)', 'hat', 'hạt', 10, 200)
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category, stock_unit = EXCLUDED.stock_unit, current_stock = EXCLUDED.current_stock;
INSERT INTO public.material_costs (material_id, avg_cost, last_import_price)
SELECT id, 96.6000, 96.6000 FROM public.materials WHERE code = 'NLH08'
ON CONFLICT (material_id) DO UPDATE SET avg_cost = EXCLUDED.avg_cost, last_import_price = EXCLUDED.last_import_price;

INSERT INTO public.materials (code, name, category, stock_unit, min_stock_alert, current_stock)
VALUES ('NLH09', 'Hạt thủy tinh xanh đậm 3mm', 'hat', 'hạt', 10, 500)
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category, stock_unit = EXCLUDED.stock_unit, current_stock = EXCLUDED.current_stock;
INSERT INTO public.material_costs (material_id, avg_cost, last_import_price)
SELECT id, 26.3560, 26.3560 FROM public.materials WHERE code = 'NLH09'
ON CONFLICT (material_id) DO UPDATE SET avg_cost = EXCLUDED.avg_cost, last_import_price = EXCLUDED.last_import_price;

INSERT INTO public.materials (code, name, category, stock_unit, min_stock_alert, current_stock)
VALUES ('NLH10', 'Hạt tình yêu M5 bạc 5mm', 'hat', 'hạt', 10, 100)
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category, stock_unit = EXCLUDED.stock_unit, current_stock = EXCLUDED.current_stock;
INSERT INTO public.material_costs (material_id, avg_cost, last_import_price)
SELECT id, 201.4000, 201.4000 FROM public.materials WHERE code = 'NLH10'
ON CONFLICT (material_id) DO UPDATE SET avg_cost = EXCLUDED.avg_cost, last_import_price = EXCLUDED.last_import_price;

INSERT INTO public.materials (code, name, category, stock_unit, min_stock_alert, current_stock)
VALUES ('NLH11', 'Hạt xỏ lỗ Sô cô la 3mm', 'hat', 'hạt', 10, 150)
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category, stock_unit = EXCLUDED.stock_unit, current_stock = EXCLUDED.current_stock;
INSERT INTO public.material_costs (material_id, avg_cost, last_import_price)
SELECT id, 87.9667, 87.9667 FROM public.materials WHERE code = 'NLH11'
ON CONFLICT (material_id) DO UPDATE SET avg_cost = EXCLUDED.avg_cost, last_import_price = EXCLUDED.last_import_price;

INSERT INTO public.materials (code, name, category, stock_unit, min_stock_alert, current_stock)
VALUES ('NLH12', 'Hạt gạo thủy tinh mắt mèo', 'hat', 'hạt', 10, 145)
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category, stock_unit = EXCLUDED.stock_unit, current_stock = EXCLUDED.current_stock;
INSERT INTO public.material_costs (material_id, avg_cost, last_import_price)
SELECT id, 130.3448, 130.3448 FROM public.materials WHERE code = 'NLH12'
ON CONFLICT (material_id) DO UPDATE SET avg_cost = EXCLUDED.avg_cost, last_import_price = EXCLUDED.last_import_price;

INSERT INTO public.materials (code, name, category, stock_unit, min_stock_alert, current_stock)
VALUES ('NLH13', 'Hạt 3mm màu 11', 'hat', 'hạt', 10, 500)
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category, stock_unit = EXCLUDED.stock_unit, current_stock = EXCLUDED.current_stock;
INSERT INTO public.material_costs (material_id, avg_cost, last_import_price)
SELECT id, 29.7900, 29.7900 FROM public.materials WHERE code = 'NLH13'
ON CONFLICT (material_id) DO UPDATE SET avg_cost = EXCLUDED.avg_cost, last_import_price = EXCLUDED.last_import_price;

INSERT INTO public.materials (code, name, category, stock_unit, min_stock_alert, current_stock)
VALUES ('NLH14', 'Hạt 2mm số 5', 'hat', 'hạt', 10, 1000)
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category, stock_unit = EXCLUDED.stock_unit, current_stock = EXCLUDED.current_stock;
INSERT INTO public.material_costs (material_id, avg_cost, last_import_price)
SELECT id, 19.3200, 19.3200 FROM public.materials WHERE code = 'NLH14'
ON CONFLICT (material_id) DO UPDATE SET avg_cost = EXCLUDED.avg_cost, last_import_price = EXCLUDED.last_import_price;

INSERT INTO public.materials (code, name, category, stock_unit, min_stock_alert, current_stock)
VALUES ('NLH15', 'Mắt mèo xanh 8mm', 'hat', 'hạt', 10, 20)
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category, stock_unit = EXCLUDED.stock_unit, current_stock = EXCLUDED.current_stock;
INSERT INTO public.material_costs (material_id, avg_cost, last_import_price)
SELECT id, 854.6500, 854.6500 FROM public.materials WHERE code = 'NLH15'
ON CONFLICT (material_id) DO UPDATE SET avg_cost = EXCLUDED.avg_cost, last_import_price = EXCLUDED.last_import_price;

INSERT INTO public.materials (code, name, category, stock_unit, min_stock_alert, current_stock)
VALUES ('NLH16', 'T', 'hat', 'hạt', 10, 0)
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category, stock_unit = EXCLUDED.stock_unit, current_stock = EXCLUDED.current_stock;
INSERT INTO public.material_costs (material_id, avg_cost, last_import_price)
SELECT id, 0.0000, 0.0000 FROM public.materials WHERE code = 'NLH16'
ON CONFLICT (material_id) DO UPDATE SET avg_cost = EXCLUDED.avg_cost, last_import_price = EXCLUDED.last_import_price;

INSERT INTO public.materials (code, name, category, stock_unit, min_stock_alert, current_stock)
VALUES ('NLC01', 'Charm hợp kim kẽm mạ điện 01 Sao', 'charm', 'cái', 10, 4)
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category, stock_unit = EXCLUDED.stock_unit, current_stock = EXCLUDED.current_stock;
INSERT INTO public.material_costs (material_id, avg_cost, last_import_price)
SELECT id, 2493.7500, 2493.7500 FROM public.materials WHERE code = 'NLC01'
ON CONFLICT (material_id) DO UPDATE SET avg_cost = EXCLUDED.avg_cost, last_import_price = EXCLUDED.last_import_price;

INSERT INTO public.materials (code, name, category, stock_unit, min_stock_alert, current_stock)
VALUES ('NLC02', 'Hạt ABS acrylic giả ngọc trai hình sao (1157)', 'charm', 'cái', 10, 20)
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category, stock_unit = EXCLUDED.stock_unit, current_stock = EXCLUDED.current_stock;
INSERT INTO public.material_costs (material_id, avg_cost, last_import_price)
SELECT id, 763.1000, 763.1000 FROM public.materials WHERE code = 'NLC02'
ON CONFLICT (material_id) DO UPDATE SET avg_cost = EXCLUDED.avg_cost, last_import_price = EXCLUDED.last_import_price;

INSERT INTO public.materials (code, name, category, stock_unit, min_stock_alert, current_stock)
VALUES ('NLC03', 'Hạt ngôi sao AB nhiều màu (08)', 'charm', 'cái', 10, 10)
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category, stock_unit = EXCLUDED.stock_unit, current_stock = EXCLUDED.current_stock;
INSERT INTO public.material_costs (material_id, avg_cost, last_import_price)
SELECT id, 2090.0000, 2090.0000 FROM public.materials WHERE code = 'NLC03'
ON CONFLICT (material_id) DO UPDATE SET avg_cost = EXCLUDED.avg_cost, last_import_price = EXCLUDED.last_import_price;

INSERT INTO public.materials (code, name, category, stock_unit, min_stock_alert, current_stock)
VALUES ('NLC04', 'Mặt vòng cổ hình ngôi sao bạc', 'charm', 'cái', 10, 50)
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category, stock_unit = EXCLUDED.stock_unit, current_stock = EXCLUDED.current_stock;
INSERT INTO public.material_costs (material_id, avg_cost, last_import_price)
SELECT id, 323.0800, 323.0800 FROM public.materials WHERE code = 'NLC04'
ON CONFLICT (material_id) DO UPDATE SET avg_cost = EXCLUDED.avg_cost, last_import_price = EXCLUDED.last_import_price;

INSERT INTO public.materials (code, name, category, stock_unit, min_stock_alert, current_stock)
VALUES ('NLC05', 'Tim ngọc trai', 'charm', 'cái', 10, 20)
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category, stock_unit = EXCLUDED.stock_unit, current_stock = EXCLUDED.current_stock;
INSERT INTO public.material_costs (material_id, avg_cost, last_import_price)
SELECT id, 676.6000, 676.6000 FROM public.materials WHERE code = 'NLC05'
ON CONFLICT (material_id) DO UPDATE SET avg_cost = EXCLUDED.avg_cost, last_import_price = EXCLUDED.last_import_price;

INSERT INTO public.materials (code, name, category, stock_unit, min_stock_alert, current_stock)
VALUES ('NLC06', 'Nấm', 'charm', 'cái', 10, 10)
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category, stock_unit = EXCLUDED.stock_unit, current_stock = EXCLUDED.current_stock;
INSERT INTO public.material_costs (material_id, avg_cost, last_import_price)
SELECT id, 3097.0000, 3097.0000 FROM public.materials WHERE code = 'NLC06'
ON CONFLICT (material_id) DO UPDATE SET avg_cost = EXCLUDED.avg_cost, last_import_price = EXCLUDED.last_import_price;

INSERT INTO public.materials (code, name, category, stock_unit, min_stock_alert, current_stock)
VALUES ('NLC07', 'Sao ngọc trai', 'charm', 'cái', 10, 50)
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category, stock_unit = EXCLUDED.stock_unit, current_stock = EXCLUDED.current_stock;
INSERT INTO public.material_costs (material_id, avg_cost, last_import_price)
SELECT id, 240.0000, 240.0000 FROM public.materials WHERE code = 'NLC07'
ON CONFLICT (material_id) DO UPDATE SET avg_cost = EXCLUDED.avg_cost, last_import_price = EXCLUDED.last_import_price;

INSERT INTO public.materials (code, name, category, stock_unit, min_stock_alert, current_stock)
VALUES ('NLC08', 'Xoáy kim loại', 'charm', 'cái', 10, 10)
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category, stock_unit = EXCLUDED.stock_unit, current_stock = EXCLUDED.current_stock;
INSERT INTO public.material_costs (material_id, avg_cost, last_import_price)
SELECT id, 1200.0000, 1200.0000 FROM public.materials WHERE code = 'NLC08'
ON CONFLICT (material_id) DO UPDATE SET avg_cost = EXCLUDED.avg_cost, last_import_price = EXCLUDED.last_import_price;

INSERT INTO public.materials (code, name, category, stock_unit, min_stock_alert, current_stock)
VALUES ('PK01', 'Móc khóa vòng', 'phu_kien', 'cái', 10, 20)
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category, stock_unit = EXCLUDED.stock_unit, current_stock = EXCLUDED.current_stock;
INSERT INTO public.material_costs (material_id, avg_cost, last_import_price)
SELECT id, 1200.0000, 1200.0000 FROM public.materials WHERE code = 'PK01'
ON CONFLICT (material_id) DO UPDATE SET avg_cost = EXCLUDED.avg_cost, last_import_price = EXCLUDED.last_import_price;

INSERT INTO public.materials (code, name, category, stock_unit, min_stock_alert, current_stock)
VALUES ('PK02', 'Dây xỏ', 'phu_kien', 'Cm', 10, 1300)
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category, stock_unit = EXCLUDED.stock_unit, current_stock = EXCLUDED.current_stock;
INSERT INTO public.material_costs (material_id, avg_cost, last_import_price)
SELECT id, 9.9615, 9.9615 FROM public.materials WHERE code = 'PK02'
ON CONFLICT (material_id) DO UPDATE SET avg_cost = EXCLUDED.avg_cost, last_import_price = EXCLUDED.last_import_price;

INSERT INTO public.materials (code, name, category, stock_unit, min_stock_alert, current_stock)
VALUES ('PK03', 'Dây xích bạc hình bầu dục (2.0mm, 2m)', 'phu_kien', 'cái', 10, 0)
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category, stock_unit = EXCLUDED.stock_unit, current_stock = EXCLUDED.current_stock;
INSERT INTO public.material_costs (material_id, avg_cost, last_import_price)
SELECT id, 0.0000, 0.0000 FROM public.materials WHERE code = 'PK03'
ON CONFLICT (material_id) DO UPDATE SET avg_cost = EXCLUDED.avg_cost, last_import_price = EXCLUDED.last_import_price;

-- 2. Sản phẩm & Size mặc định (3 mẫu)
INSERT INTO public.products (code, name, slug)
VALUES ('SP01', 'Vòng Tinh Tú (Xanh hải quân - Linen - Cà phê)', 'sp01')
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.product_variants (product_id, sku, size_label, wrist_size_cm, selling_price)
SELECT id, 'SP01-M', 'M (16cm)', 16, 35000 FROM public.products WHERE code = 'SP01'
ON CONFLICT (sku) DO UPDATE SET selling_price = EXCLUDED.selling_price;
INSERT INTO public.product_variant_costs (variant_id, labor_minutes, target_margin)
SELECT id, 40, 0.55 FROM public.product_variants WHERE sku = 'SP01-M'
ON CONFLICT (variant_id) DO UPDATE SET labor_minutes = EXCLUDED.labor_minutes, target_margin = EXCLUDED.target_margin;

INSERT INTO public.products (code, name, slug)
VALUES ('SP02', 'Vòng Mây Xanh (Macaron blue - Hạt trắng)', 'sp02')
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.product_variants (product_id, sku, size_label, wrist_size_cm, selling_price)
SELECT id, 'SP02-M', 'M (16cm)', 16, 22000 FROM public.products WHERE code = 'SP02'
ON CONFLICT (sku) DO UPDATE SET selling_price = EXCLUDED.selling_price;
INSERT INTO public.product_variant_costs (variant_id, labor_minutes, target_margin)
SELECT id, 40, 0.55 FROM public.product_variants WHERE sku = 'SP02-M'
ON CONFLICT (variant_id) DO UPDATE SET labor_minutes = EXCLUDED.labor_minutes, target_margin = EXCLUDED.target_margin;

INSERT INTO public.products (code, name, slug)
VALUES ('SP03', 'Vòng Rừng Nâu (Cà phê - Sô cô la - Sao bạc)', 'sp03')
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.product_variants (product_id, sku, size_label, wrist_size_cm, selling_price)
SELECT id, 'SP03-M', 'M (16cm)', 16, 25000 FROM public.products WHERE code = 'SP03'
ON CONFLICT (sku) DO UPDATE SET selling_price = EXCLUDED.selling_price;
INSERT INTO public.product_variant_costs (variant_id, labor_minutes, target_margin)
SELECT id, 40, 0.5 FROM public.product_variants WHERE sku = 'SP03-M'
ON CONFLICT (variant_id) DO UPDATE SET labor_minutes = EXCLUDED.labor_minutes, target_margin = EXCLUDED.target_margin;

-- 3. Công thức định mức (BOM) (14 dòng)
INSERT INTO public.variant_recipe_items (variant_id, material_id, quantity, item_role)
SELECT pv.id, m.id, 60, 'material'
FROM public.product_variants pv, public.materials m
WHERE pv.sku = 'SP01-M' AND m.code = 'NLD07'
ON CONFLICT (variant_id, material_id, item_role) DO UPDATE SET quantity = EXCLUDED.quantity;
INSERT INTO public.variant_recipe_items (variant_id, material_id, quantity, item_role)
SELECT pv.id, m.id, 40, 'material'
FROM public.product_variants pv, public.materials m
WHERE pv.sku = 'SP01-M' AND m.code = 'NLD04'
ON CONFLICT (variant_id, material_id, item_role) DO UPDATE SET quantity = EXCLUDED.quantity;
INSERT INTO public.variant_recipe_items (variant_id, material_id, quantity, item_role)
SELECT pv.id, m.id, 40, 'material'
FROM public.product_variants pv, public.materials m
WHERE pv.sku = 'SP01-M' AND m.code = 'NLD01'
ON CONFLICT (variant_id, material_id, item_role) DO UPDATE SET quantity = EXCLUDED.quantity;
INSERT INTO public.variant_recipe_items (variant_id, material_id, quantity, item_role)
SELECT pv.id, m.id, 6, 'material'
FROM public.product_variants pv, public.materials m
WHERE pv.sku = 'SP01-M' AND m.code = 'NLH09'
ON CONFLICT (variant_id, material_id, item_role) DO UPDATE SET quantity = EXCLUDED.quantity;
INSERT INTO public.variant_recipe_items (variant_id, material_id, quantity, item_role)
SELECT pv.id, m.id, 4, 'material'
FROM public.product_variants pv, public.materials m
WHERE pv.sku = 'SP01-M' AND m.code = 'NLH04'
ON CONFLICT (variant_id, material_id, item_role) DO UPDATE SET quantity = EXCLUDED.quantity;
INSERT INTO public.variant_recipe_items (variant_id, material_id, quantity, item_role)
SELECT pv.id, m.id, 1, 'material'
FROM public.product_variants pv, public.materials m
WHERE pv.sku = 'SP01-M' AND m.code = 'NLC01'
ON CONFLICT (variant_id, material_id, item_role) DO UPDATE SET quantity = EXCLUDED.quantity;
INSERT INTO public.variant_recipe_items (variant_id, material_id, quantity, item_role)
SELECT pv.id, m.id, 120, 'material'
FROM public.product_variants pv, public.materials m
WHERE pv.sku = 'SP02-M' AND m.code = 'NLD05'
ON CONFLICT (variant_id, material_id, item_role) DO UPDATE SET quantity = EXCLUDED.quantity;
INSERT INTO public.variant_recipe_items (variant_id, material_id, quantity, item_role)
SELECT pv.id, m.id, 10, 'material'
FROM public.product_variants pv, public.materials m
WHERE pv.sku = 'SP02-M' AND m.code = 'NLH03'
ON CONFLICT (variant_id, material_id, item_role) DO UPDATE SET quantity = EXCLUDED.quantity;
INSERT INTO public.variant_recipe_items (variant_id, material_id, quantity, item_role)
SELECT pv.id, m.id, 2, 'material'
FROM public.product_variants pv, public.materials m
WHERE pv.sku = 'SP02-M' AND m.code = 'NLH07'
ON CONFLICT (variant_id, material_id, item_role) DO UPDATE SET quantity = EXCLUDED.quantity;
INSERT INTO public.variant_recipe_items (variant_id, material_id, quantity, item_role)
SELECT pv.id, m.id, 1, 'material'
FROM public.product_variants pv, public.materials m
WHERE pv.sku = 'SP02-M' AND m.code = 'NLH08'
ON CONFLICT (variant_id, material_id, item_role) DO UPDATE SET quantity = EXCLUDED.quantity;
INSERT INTO public.variant_recipe_items (variant_id, material_id, quantity, item_role)
SELECT pv.id, m.id, 120, 'material'
FROM public.product_variants pv, public.materials m
WHERE pv.sku = 'SP03-M' AND m.code = 'NLD01'
ON CONFLICT (variant_id, material_id, item_role) DO UPDATE SET quantity = EXCLUDED.quantity;
INSERT INTO public.variant_recipe_items (variant_id, material_id, quantity, item_role)
SELECT pv.id, m.id, 8, 'material'
FROM public.product_variants pv, public.materials m
WHERE pv.sku = 'SP03-M' AND m.code = 'NLH11'
ON CONFLICT (variant_id, material_id, item_role) DO UPDATE SET quantity = EXCLUDED.quantity;
INSERT INTO public.variant_recipe_items (variant_id, material_id, quantity, item_role)
SELECT pv.id, m.id, 6, 'material'
FROM public.product_variants pv, public.materials m
WHERE pv.sku = 'SP03-M' AND m.code = 'NLH04'
ON CONFLICT (variant_id, material_id, item_role) DO UPDATE SET quantity = EXCLUDED.quantity;
INSERT INTO public.variant_recipe_items (variant_id, material_id, quantity, item_role)
SELECT pv.id, m.id, 1, 'material'
FROM public.product_variants pv, public.materials m
WHERE pv.sku = 'SP03-M' AND m.code = 'NLC01'
ON CONFLICT (variant_id, material_id, item_role) DO UPDATE SET quantity = EXCLUDED.quantity;
