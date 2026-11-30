"use client";

import { useEffect } from "react";

/**
 * เลื่อนไปยัง #anchor หลังหน้าแสดงผล (ลิงก์จากฟอร์มหรือคู่มือที่ชี้ไปหัวข้อย่อย)
 * หน้าจอโหลดของแอปและ router อาจเลื่อนกลับบนสุดหลัง mount จึงลองซ้ำจนตำแหน่งนิ่ง
 * และหยุดทันทีเมื่อผู้ใช้เลื่อนเอง
 */
export function ScrollToHash() {
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!id) return;
    let tries = 0;
    let settled = 0;
    const stop = () => window.clearInterval(timer);
    const timer = window.setInterval(() => {
      const target = document.getElementById(id);
      tries += 1;
      if (!target || tries > 25) return stop();
      const top = target.getBoundingClientRect().top;
      if (target.offsetHeight > 0 && top >= 0 && top < 160) {
        settled += 1;
        if (settled >= 3) stop();
        return;
      }
      settled = 0;
      target.scrollIntoView({ block: "start" });
    }, 200);
    window.addEventListener("wheel", stop, { once: true, passive: true });
    window.addEventListener("touchmove", stop, { once: true, passive: true });
    window.addEventListener("keydown", stop, { once: true });
    return () => {
      stop();
      window.removeEventListener("wheel", stop);
      window.removeEventListener("touchmove", stop);
      window.removeEventListener("keydown", stop);
    };
  }, []);
  return null;
}
