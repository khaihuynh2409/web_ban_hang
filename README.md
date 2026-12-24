# Hệ Thống Quản Lý Nội Bộ Shop Vòng Tay Handmade

Ứng dụng web quản lý nội bộ (nguyên vật liệu, giá vốn, giá bán, đơn hàng, khách hàng và lời lỗ) dành riêng cho chủ shop và nhân viên.

---

## 1. Hướng dẫn cài đặt từ đầu (dành cho người không biết lập trình)

### Bước 1: Tạo tài khoản & dự án Supabase (Miễn phí)
1. Truy cập https://supabase.com và đăng nhập.
2. Bấm **New Project**, đặt tên dự án (ví dụ `shop-vong-tay`), chọn Region **Singapore**, đặt mật khẩu Database (nhớ lưu lại mật khẩu này).
3. Chờ 1–2 phút để Supabase khởi tạo xong.

### Bước 2: Chạy 5 file Migration để tạo toàn bộ bảng dữ liệu
Ở menu bên trái Supabase, vào **SQL Editor** → bấm **New query** và chạy **lần lượt đúng thứ tự** nội dung 5 file trong thư mục `supabase/migrations/`:
1. `0001_phase1_core.sql` (Phân quyền, tài khoản, cài đặt, vật liệu, nhà cung cấp)
2. `0002_phase2_inventory.sql` (Phiếu nhập, sổ kho, giá bình quân)
3. `0003_phase3_products_quotes.sql` (Sản phẩm, size, công thức, báo giá)
4. `0004_phase4_orders_customers.sql` (Khách hàng, đơn hàng, trừ kho đồng thời)
5. `0005_phase5_expenses.sql` (Chi phí vận hành)

*(Tùy chọn dữ liệu mẫu)*: Nếu muốn có sẵn 13 vật liệu và 3 nhà cung cấp mẫu để thử nghiệm, chạy thêm file `supabase/seed_demo.sql`. **Không chạy file này lên dữ liệu thật nếu bạn muốn tự nhập từ đầu.**

### Bước 3: Tạo tài khoản Chủ shop đầu tiên
1. Trên Supabase vào **Authentication** → **Users** → **Add user** → **Create new user**.
2. Nhập Email + Mật khẩu → tích **Auto Confirm User** → **Create user**.
3. Copy **User UID** vừa tạo, rồi vào **SQL Editor** chạy lệnh:
   ```sql
   INSERT INTO public.profiles (id, email, full_name, role, is_active)
   VALUES ('DAN_USER_UID_VAO_DAY', 'email-chu-shop@example.com', 'Chủ Shop', 'owner', true);
   ```

### Bước 4: Cấu hình biến môi trường
1. Trong thư mục `web`, copy file `.env.example` thành `.env.local`.
2. Vào Supabase → **Project Settings** → **API** để lấy 3 khóa dán vào `.env.local`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` *(khóa bí mật, chỉ chạy ở máy chủ, không chia sẻ)*

### Bước 5: Chạy trên máy tính
Mở Terminal / PowerShell tại `C:\Users\QUOC KHAI\Downloads\app\web`:
```bash
npm install
npm run dev
```
Mở trình duyệt vào http://localhost:3000.

---

## 2. Chạy kiểm thử tự động & Build
```bash
npm test
npm run lint
npm run build
```

---

## 3. Triển khai lên mạng để dùng trên điện thoại (Vercel - Miễn phí)
1. Tạo tài khoản GitHub (https://github.com) và đẩy thư mục `web` lên một Repository **Private** (riêng tư).
2. Đăng nhập https://vercel.com bằng GitHub → bấm **Add New Project** → chọn repository vừa tạo.
3. Trong mục **Environment Variables**, thêm 3 biến giống hệt file `.env.local` (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`).
4. Bấm **Deploy**. Sau ~1 phút bạn sẽ có đường link `https://...vercel.app` để mở trên cả điện thoại và máy tính.

---

## 4. Sao lưu & Khôi phục dữ liệu
- **Xuất Excel định kỳ:** Vào mục **Báo cáo lời/lỗ** → bấm **Xuất Excel** để lưu bảng doanh thu, tồn kho về máy tính mỗi tuần.
- **Sao lưu toàn bộ Database:**
  1. Trên Supabase vào **Project Settings → Database → Connection string (URI)** để lấy đường dẫn kết nối.
  2. Chạy lệnh sau trên máy tính (cần cài PostgreSQL client):
     ```bash
     pg_dump "URI_CUA_BAN" > backup_shop_vong_tay.sql
     ```
- **Khôi phục:** Khi cần khôi phục sang dự án mới, chạy:
  ```bash
  psql "URI_MOI" < backup_shop_vong_tay.sql
  ```
