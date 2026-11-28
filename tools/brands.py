# Detect brand from product name (EN/AR). Only fills empty brands. Used for catalog.json and the live DB SQL.
import re
BRANDS = [
 ("Almarai", r"\bal ?marai\b|المراعي"), ("Al Ain", r"\bal ain\b|العين"), ("Oasis", r"\boasis\b|أوسيس"), ("Pepsi", r"\bpepsi\b|بيبسي"), ("7UP", r"\b7 ?up\b|سفن أب"),
 ("Mountain Dew", r"mountain dew|ماونتن ديو"), ("Sprite", r"\bsprite\b|سبرايت"), ("Coca-Cola", r"coca|coke|كوكاكولا"), ("Vimto", r"\bvimto\b|فيمتو"), ("Kinza", r"\bkinza\b|كينزا"),
 ("Bonjus", r"\bbonjus\b|بونجوس"), ("Seles", r"\bseles\b|سيليس"), ("Leo", r"\bleo\b|ليو "), ("Ammar", r"\bammar\b|عمار"), ("Mandarin", r"\bmandarin\b|ماندرين"),
 ("Ahmad Tea", r"ahmad tea|شاي أحمد"), ("Gihan", r"\bgihan\b|جيهان"), ("Cherry", r"\bcherry tea\b|cherry ceylon|شاي تشيري"), ("Al Ghazaleen", r"ghazaleen|الغزالين"),
 ("Najjar", r"\bnajjar\b|نجار"), ("Al Shami", r"al shami coffee|قهوة الشامي|shami gold"), ("Hamwi", r"\bhamwi\b|حموي"), ("Kharta", r"kharta|خارطة"),
 ("Lugano", r"\blugano\b|لوغانو"), ("Barakat", r"\bbarakat\b|بركات"), ("Orly", r"\borly\b|أورلي"), ("Excellent", r"\bexcellent\b|إكسلنت"), ("Lamees", r"\blamees\b|لميس"),
 ("Cosby", r"\bcosby\b|كوسبي"), ("Rannan", r"\brannan\b|رنان"), ("GPR", r"\bgpr\b|جي بي آر"), ("Temali", r"\btemali\b|تمالي"), ("Belvita", r"belvita|بيلفيتا"), ("Sun Bites", r"sun ?bites|صن بايتس"),
 ("Octopus", r"octopus|أوكتوبس"), ("Derby", r"\bderby\b|ديربي"), ("Asala", r"\basala\b|أصالة"), ("Knorr", r"\bknorr\b|كنور"), ("Maggi", r"\bmaggi\b|ماجي"),
 ("Tilda", r"\btilda\b|تيلدا"), ("India Gate", r"india gate|إنديا جيت"), ("Sunwhite", r"sun ?white|صن وايت"), ("Barilla", r"\bbarilla\b|باريلا"), ("Jenan", r"\bjenan\b|جنان"),
 ("Madanli", r"ma[nd]+anli|mandanli|مدنلي"), ("Al Kasih", r"al ?kasih|الكسيح"), ("Pomi", r"\bpomi\b|بومي"), ("DCL", r"\bdcl\b"), ("Al Allali", r"allali|العلالي"),
 ("Golden Shine", r"golden shine|جولدن شاين"), ("Al Arjawi", r"arjawi|العرجاوي"), ("Abu Ayesh", r"abu ayesh|أبو عايش"), ("Zwan", r"\bzwan\b|زوان"), ("Bloudan", r"bloudan|بلودان"),
 ("Jamal Al Sham", r"jamal al sham|جمال الشام"), ("Yamama", r"yamama|يمامة"), ("Riyadh", r"\briyadh\b|الرياض"), ("Rimas", r"\brimas\b|ريماس"), ("Saeed Al Shami", r"saeed al shami|سعيد الشامي"),
 ("Pinar", r"\bpinar\b|بينار"), ("Alattar", r"alattar|al attar|العطار"), ("Masaarna", r"masaarna|مسارنا"), ("Zarzour", r"zarzour|زرزور"), ("Watties", r"watties|واتيز"),
 ("Al Burj", r"al burj|البرج"), ("Sahool Halab", r"sahool|سهول حلب"), ("Colgate", r"colgate|كولجيت"), ("Olivant", r"olivant|أوليفانت"), ("Al Shagara", r"shagara|الشجرة المباركة"),
 ("Senabel", r"senabel|سنابل"), ("Kapatelo", r"kapatelo|كباتيلو"), ("Agyad", r"agyad|أجياد"), ("Boco", r"\bboco\b|بوكو"), ("Leo", r"ليو"), ("Al Ain", r"مياه العين"),
]
RX = [(b, re.compile(p, re.I)) for b, p in BRANDS]
def detect(en, ar):
    t = f" {en} {ar} "
    for b, rx in RX:
        if rx.search(t): return b
    return ""
