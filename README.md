# Zirect Artist Release Explorer

Web nội bộ để dán link nghệ sĩ Spotify và xem Album, EP, Track theo thời gian từ mới đến cũ, kèm ngày phát hành, label và các dòng bản quyền `C` / `P`.

## Chạy local

Yêu cầu Node.js 20 trở lên.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Dev server dùng Webpack thay cho cache Turbopack để tương thích ổn định với workspace trên volume macOS/exFAT.

Mở [http://localhost:3000](http://localhost:3000). Nút **Dùng link mẫu** chạy không cần API key.

## Nối dữ liệu Spotify

1. Tạo app tại [Spotify for Developers](https://developer.spotify.com/dashboard).
2. Điền `SPOTIFY_CLIENT_ID` và `SPOTIFY_CLIENT_SECRET` vào `.env.local`.
3. Có thể đổi market bằng `SPOTIFY_MARKET=VN`.
4. Khởi động lại dev server.

Secret chỉ được dùng trong API route phía server; trình duyệt không nhận được secret.

## Dữ liệu và cách phân loại

- Danh sách được phân trang, loại trùng theo Spotify release ID và sắp xếp theo ngày giảm dần.
- Spotify chỉ có loại `album`, `single`, `compilation`, không có enum EP. MVP xếp single 1 track thành `Track`, single nhiều track hoặc tên có "EP" thành `EP`.
- Độ chính xác của ngày (`year`, `month`, `day`) được giữ nguyên; giao diện không tự bịa ngày/tháng.
- `© / C` là dòng copyright cho tác phẩm hoặc nội dung được nêu trong metadata.
- `℗ / P` là copyright của bản ghi âm/master.

Spotify API công khai **ngày phát hành catalog**, không công khai thời điểm distributor giao file hoặc DSP nhập kho. Muốn có thời gian phân phối chính xác cần dữ liệu từ distributor/label hoặc DDEX, không thể suy ra từ ngày Spotify.

## API nội bộ

`POST /api/releases`

```json
{
  "url": "https://open.spotify.com/artist/ARTIST_ID"
}
```

Response được chuẩn hoá trong [`lib/types.ts`](./lib/types.ts). Adapter Spotify nằm trong [`lib/spotify.ts`](./lib/spotify.ts), nên có thể thêm Apple Music/MusicBrainz sau mà không đổi component giao diện.

## Kiểm tra

```bash
npm run typecheck
npm run build
```
