# KYZEN CHAT

Ứng dụng nhắn tin web dùng HTML, CSS, JavaScript (ES modules), Firebase Authentication và Cloud Firestore. Hosting frontend bằng GitHub Pages.

## Tính năng trong bản đầu
- Đăng ký / đăng nhập email và mật khẩu.
- Đăng nhập Google.
- Hồ sơ công khai tối thiểu: tên, username, avatar.
- Tìm người dùng theo username chính xác.
- Nhắn tin 1-1 realtime.
- Responsive desktop/mobile.

## 1. Tạo Firebase project
1. Mở https://console.firebase.google.com/ và tạo project.
2. Vào Project settings → General → Your apps → Add app → Web.
3. Đăng ký app và sao chép `firebaseConfig` vào `firebase-config.js`.
4. Authentication → Sign-in method: bật Email/Password và Google.
5. Authentication → Settings → Authorized domains: thêm `YOUR_GITHUB_USERNAME.github.io` (và domain tùy chỉnh nếu có).
6. Firestore Database → Create database. Chọn vị trí gần người dùng, ví dụ asia-southeast1 nếu được cung cấp.
7. Vào Firestore → Rules, dán nội dung `firestore.rules` và Publish.

## 2. Chạy thử local
Cần Python hoặc Node.js để chạy static server. Trong thư mục dự án:
```powershell
py -m http.server 8080
```
Mở http://localhost:8080. Không mở index.html trực tiếp bằng `file://` vì JavaScript modules cần HTTP.

## 3. Deploy GitHub Pages
1. Tạo repository `KYZEN-CHAT` trên GitHub.
2. Upload `index.html`, `styles.css`, `app.js`, `firebase-config.js` lên root repository.
3. Commit lên branch `main`.
4. Repository → Settings → Pages → Build and deployment → Deploy from a branch.
5. Chọn `main` và folder `/ (root)`, Save.
6. Chờ workflow hoàn tất. URL dạng `https://USERNAME.github.io/KYZEN-CHAT/`.
7. Thêm `USERNAME.github.io` vào Firebase Authorized domains.

## 4. Bảo mật và giới hạn
- `firebase-config.js` chứa Firebase web config, không phải service-account secret. Không bao giờ đưa service account JSON/private key vào website.
- Firestore Rules là lớp bảo vệ dữ liệu bắt buộc. Không để rules ở chế độ test/public.
- Bản demo tìm username chính xác bằng query. Chưa có cơ chế username duy nhất được backend bảo đảm; khi có người dùng thật cần thêm Cloud Function/transaction để claim username atomically.
- Chưa có gửi ảnh/tệp, nhóm chat, trạng thái online, read receipts, push notification, chặn/báo cáo người dùng, khôi phục mật khẩu tùy biến.
- Không có end-to-end encryption. Firestore security rules kiểm soát quyền truy cập nhưng không thay thế E2EE.
- Không công khai email người dùng trong directory.
- Google OAuth cần bật provider và Authorized domains.
- Firestore query conversations có thể yêu cầu composite index; nếu Firebase báo thiếu index, mở link được cung cấp trong console để tạo index.
- Firebase Spark có quota miễn phí và giới hạn; theo dõi usage/billing trong Firebase Console.

## 5. Cấu trúc
```
KYZEN-CHAT/
├── index.html
├── styles.css
├── app.js
├── firebase-config.js
├── firestore.rules
└── README.md
```

## 6. Ghi chú triển khai
Đây là MVP client-side. Trước khi mở rộng cho cộng đồng lớn, nên bổ sung Cloud Functions để xác thực username duy nhất, rate limit, chống spam, moderation/report/block, và kiểm thử rules bằng Firebase Emulator Suite.
