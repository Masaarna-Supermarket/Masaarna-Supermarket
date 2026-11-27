# Request to Phenix support: read-only API access (copy, paste, send yourself)

Send through your usual Phenix support channel (the person/number that installed or supports your Phenix, or the support contact on phenixsoft.com). Do **not** paste the token they send into chat; type it only into the probe window or the hosting secret store.

---

**English**

Subject: API access request – read-only token for our online store (Masaarna Supermarket)

Hello Phenix Support,

We are Masaarna Supermarket (Tilal City, Siyouh, Sharjah). We are building our own online store and want it to show the same prices and stock as our Phenix system.

Please help us with:
1. Enable **DataService** (REST API) on our Phenix server, and tell us the port (usually 8282).
2. Issue a **`phenixtoken` with READ-ONLY rights**: items/materials, units and prices, stock per warehouse, item classes, item images. No permission to create or change anything.
3. Confirm the API method to read **stock quantity per warehouse** (is `Material_Resturant_RemainAmount` the real stock?).
4. Recommended limits: how often may we call `ItemsGetChanges` (e.g. every 5 minutes) and the best page size for `ItemsGetAllList`, so the POS is never slowed down.
5. Later (not now): the method to post a sales invoice from the website.

Company ID: ______  Branch ID: ______  Phenix version: ______

Thank you,
Saad – Masaarna Supermarket – +971 6 715 8201

---

**العربية**

الموضوع: طلب صلاحية API للقراءة فقط – متجر مسارنا الإلكتروني

مرحباً فريق دعم فينكس،

نحن سوبرماركت مسارنا (مدينة تلال، السيوح، الشارقة). نقوم ببناء متجر إلكتروني خاص بنا ونريد أن يعرض نفس الأسعار والمخزون الموجودة في نظام فينكس.

نرجو مساعدتنا في:
1. تفعيل **DataService** (واجهة REST) على سيرفر فينكس لدينا وإعلامنا بالمنفذ (عادةً 8282).
2. إصدار **`phenixtoken` بصلاحية قراءة فقط**: الأصناف، الوحدات والأسعار، المخزون لكل مستودع، مجموعات الأصناف، صور الأصناف. بدون أي صلاحية إضافة أو تعديل.
3. تأكيد طريقة قراءة **كمية المخزون لكل مستودع** (هل `Material_Resturant_RemainAmount` هو المخزون الفعلي؟).
4. الحدود المقترحة: كم مرة يمكننا استدعاء `ItemsGetChanges` (مثلاً كل 5 دقائق) وأفضل حجم صفحة لـ `ItemsGetAllList` حتى لا يتأثر نظام نقاط البيع.
5. لاحقاً (ليس الآن): طريقة إرسال فاتورة مبيعات من الموقع.

رقم الشركة: ______  رقم الفرع: ______  إصدار فينكس: ______

شكراً لكم،
سعد – سوبرماركت مسارنا – ‎+971 6 715 8201
