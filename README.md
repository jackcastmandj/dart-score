# Dart Night

ตัวนับแต้มสำหรับปาเป้าจริง 2 คน โหมด 301 Straight Out คนละ 3 ดอกต่อเทิร์น เปิดห้องเดียวกันจากมือถือคนละเครื่อง พอถึงตาตัวเองให้เลือกเลขและตัวคูณ หรือเลือก 0, 25, 50 แล้วกดบันทึกทีละดอก คะแนนจะอัปเดตทั้งสองฝั่ง

## ลองบนเครื่อง

```sh
npm run dev
```

เปิด http://localhost:3000 แล้วใช้หน้าต่างส่วนตัวสำหรับผู้เล่นคนที่ 2 โหมดนี้เก็บห้องในหน่วยความจำและล้างเมื่อปิดเซิร์ฟเวอร์

## ขึ้น Vercel

1. แตก ZIP แล้วอัปโฟลเดอร์โปรเจกต์ขึ้น GitHub ให้ `vercel.json` อยู่ระดับบนสุดของโปรเจกต์
2. สร้าง Redis ที่ [Upstash Console](https://console.upstash.com/) แล้วคัดลอก REST URL และ REST Token ที่มีสิทธิ์เขียน
3. Import repo ใน Vercel เลือก Framework Preset เป็น Other ตั้ง Environment Variables `UPSTASH_REDIS_REST_URL` และ `UPSTASH_REDIS_REST_TOKEN` สำหรับ Production แล้ว Deploy ถ้าเพิ่มค่าหลัง Deploy ให้ Redeploy
4. เปิด URL Production สร้างห้อง แล้วกดคัดลอกลิงก์ส่งให้เพื่อน

เก็บ REST Token เป็นค่า Environment Variable ฝั่งเซิร์ฟเวอร์เท่านั้น ห้องหมดอายุหลังไม่มีการเปลี่ยนสถานะ 24 ชั่วโมง


