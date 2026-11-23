# 🎉 Party Games

99 mini-game party chơi ngay trên trình duyệt, 1–4 người. Mỗi người dùng điện thoại của mình làm tay cầm, hoặc chơi với máy (bot) trên một thiết bị. Không cần cài đặt, không cần tài khoản.

**▶ Chơi ngay:** https://anhtaictv.github.io/party-games/

## Cách chơi

1. Mở link trên, nhập tên.
2. **Chơi với máy:** chọn game, bấm **▶ Chơi**. Các chỗ còn lại do máy chơi.
3. **Chơi cùng bạn bè:** chọn game, bấm **Phòng** để tạo phòng, đọc mã 4 số cho bạn. Bạn bè mở cùng link, nhập mã để vào. Tối đa 4 người, chủ phòng có thể thêm máy cho đủ chỗ.

Điều khiển:
- **Điện thoại:** cần điều khiển ảo bên trái, nút A/B/X/Y bên phải. Xoay ngang để chơi toàn màn hình.
- **Máy tính:** phím mũi tên / WASD để di chuyển, phím tắt của nút ghi ngay trên nút. `Esc` để thoát game.
- **iPhone:** bấm *Chia sẻ → Thêm vào MH chính* để chơi toàn màn hình như app.
- Nhạc nền tắt sẵn, bấm 🎵 để bật.

## Danh sách game

Né & sinh tồn, đối kháng, đua, trí nhớ, phản xạ, thể thao, trò chơi dân gian... Gồm:

Sumo, Sàn Sụp Ba Tầng, Nhảy Laser, Bóng Nảy, Né Đèn Rọi, Pháo Biên, Mưa Đạn Cối, Gạch Vỡ, Vòng Lửa, Đảo Dung Nham, Mưa Đạn, Giữ Vương Miện, Chuyền Bom, Đấm Bay, Sơn Sân, Vệt Sáng, Chiêu Mộ Quân, Cá Lớn Nuốt Cá Bé, Lăn Cầu Tuyết, Đèn Xanh Đèn Đỏ, Lỗ Trên Tường, Xe Tăng, Trộm Trái Cây, Mùa Thu Hoạch, Bắt Gà, Chở Tiền Qua Phố, Cao Bồi Rút Súng, Cò Quay Búa, Bơm Bóng Bay, Chuyền Bóng Nổ, Chia Hay Cướp, Chuỗi Nhớ, Đếm Thú, Bắn Bia, Bóng Chày, Xếp Hộp, Kéo Co, Bầu Cua, Phi Tiêu Xoay, Cổng Toán, Cổng Màu, Chim Vỗ Cánh, Phi Công, Né Ong, Nhảy Dây, Chạy Kịp, Đua Thuyền, Cầu Kính, Nhớ Đường Tìm Kho Báu, Bóng Bàn, Đấu Kiếm, Đua Xe, Phi Đội Bắn Máy Bay, Né Phi Thuyền, Pháo Binh, Chạy Gõ Chữ, Bóng Đá, Bom Bong Bóng, Diệt Trùm, Vua Bom, Đá Bom, Đua Xếp Gạch, Giếng Gạch Chung, Bi-a Loạn, Đào Vàng, Lăn Trứng, Mê Cung Sương Mù, Lùa Vịt, Bắt Chó, Bốn Chân, Ai Là Người Thật, Quán Trà Sữa, Buộc Dây, Đổi Máy, Phá Két, Vẽ Lại, Nối Số, Câu Cá, Chuyền Trái Cây, Chuyển Nhà, Công Viên Leo Trèo, Chiếm Đất, Cầu Băng, Bắt Đom Đóm, Đuổi Hình Bắt Bóng, Rắn Săn Mồi, Ném Bóng Né, Tranh Ghế, Rồng Rắn Lên Mây, Bịt Mắt Bắt Dê, Ô Ăn Quan, Oẳn Tù Tì, Đập Chuột, Trốn Tìm, Ném Ky, Khúc Côn Cầu Bàn, Bóng Chuyền Bãi Biển, Trượt Đá Băng, Ném Rổ Tốc Độ.

Luật và nút bấm của từng game hiện ngay trong app trước khi vào ván.

## Chạy trên máy

Cần Node.js 20.11 trở lên.

```bash
npm install
npm start      # http://localhost:3210
npm test       # chạy thử mọi game với bot
```

Các máy cùng mạng Wi-Fi mở `http://<IP-máy-chủ>:3210` để vào chung phòng.

## Cấu trúc

```
server.js            máy chủ HTTP + WebSocket, chạy logic game 30 tick/giây
public/index.html    giao diện
public/app.js        sảnh, phòng, tay cầm, âm thanh
public/games/        mỗi game là một module: meta, init, step, bot, render
test.js              kiểm tra mọi game chạy hết ván không lỗi
```

Thêm game: viết module trong `public/games/`, import vào `public/games/index.js`.

## Triển khai

- **Giao diện:** GitHub Pages, tự deploy thư mục `public/` mỗi lần push lên `main` (`.github/workflows/pages.yml`).
- **Phòng online:** máy chủ WebSocket chạy trên Render (`render.yaml`). Gói miễn phí sẽ ngủ khi không dùng, lần vào đầu có thể chờ khoảng 30–60 giây.
