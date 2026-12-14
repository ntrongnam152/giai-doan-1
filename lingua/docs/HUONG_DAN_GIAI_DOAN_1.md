# Hướng dẫn Giai đoạn 1: chạy thử, cấu hình Supabase, triển khai

## 1. Tạo project Supabase
1. Vào supabase.com, tạo project mới (chọn vùng gần Việt Nam, ví dụ Singapore).
2. Vào **SQL Editor**, dán toàn bộ `supabase/migrations/001_auth_profiles.sql`, bấm **Run**.
3. Vào **Project Settings → API**, chép `Project URL` và `anon public key`.

## 2. Bật đăng nhập
- **Email**: Authentication → Providers → Email (mặc định đã bật). Muốn đăng nhập ngay không cần xác nhận email khi thử, tắt "Confirm email".
- **Google**: tạo OAuth Client ID (loại Web) trong Google Cloud Console. Thêm vào *Authorized redirect URIs* địa chỉ callback hiển thị ở Authentication → Providers → Google. Dán Client ID và Secret vào Supabase.
- Authentication → URL Configuration: đặt **Site URL** là địa chỉ website (ví dụ https://ten-ban.vercel.app) và thêm `http://localhost:5173` vào **Redirect URLs**.

## 3. Chạy trên máy
```
npm install
cp .env.example .env.local   # điền URL và anon key
npm run dev
```
Mở http://localhost:5173.

## 4. Tạo tài khoản Admin đầu tiên
Đăng ký một tài khoản trên website, rồi chạy trong SQL Editor:
```
update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'email-cua-ban@gmail.com');
```
Đăng nhập lại, menu sẽ có mục **Quản trị**.

## 5. Triển khai
- **Vercel**: import repo, framework Vite, thêm 2 biến môi trường `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`. File `vercel.json` đã xử lý định tuyến.
- **Netlify**: thêm 2 biến tương tự. File `netlify.toml` đã có sẵn.
- Không bao giờ đưa `service_role key` vào frontend.

## 6. Danh sách kiểm tra Giai đoạn 1
- [ ] Đăng ký bằng email, đăng nhập, đăng xuất.
- [ ] Đăng nhập bằng Google.
- [ ] Đổi tên hiển thị và mục tiêu ngày, tải lại trang vẫn giữ.
- [ ] Đăng nhập trên điện thoại và máy tính thấy cùng dữ liệu.
- [ ] Menu có đủ 8 mục; streak 🔥 hiện cạnh tiêu đề, không nằm trong menu.
- [ ] Chế độ sáng/tối hoạt động.
- [ ] Tài khoản thường không vào được `/admin`; không tự đổi được role (thử trong SQL Editor với vai trò user).
