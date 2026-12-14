# Vánoční turnaj Skuhrov – první testovací verze
Samostatný statický web HTML/CSS/JS + Supabase, stejně jako DFL. Žádné původní údaje ani klíče nejsou převzaty.
## Místní test
Rozbal ZIP, ve složce spusť `python -m http.server 8000`, otevři http://localhost:8000/admin.html. Bez konfigurace se data ukládají do localStorage pouze v tomto prohlížeči. Veřejný web je index.html. Pro reset místních dat vymaž klíč sku-demo v úložišti prohlížeče.
## Online
1. Vytvoř nový Supabase projekt a v Authentication > Users založ správce. Zkopíruj jeho UUID.
2. V database.sql nahraď obě nulová UUID jeho UUID a spusť v SQL Editoru nového projektu.
3. V config.js doplň URL projektu, veřejný publishable/anon klíč a UUID správce. Nikdy nepoužívej service_role nebo secret klíč.
4. Nahraj soubory do nového GitHub repozitáře a zapni GitHub Pages z main/root. Otevři admin.html a přihlas se. Ověř čtení bez přihlášení a zápis pouze správcem.
## Omezení první verze
Jeden ročník, jeden brankář za tým na zápas, bez editace soupisek a týmů, bez archivace, QR a ručního řešení úplné shody v tabulce. Úplná shoda blokuje nasazení. Rozpis střídá skupiny, ale nezaručuje minimální odpočinek. Čas se zadává v časové zóně prohlížeče (použij českou). Skupiny se po nasazení uzamknou. Záloha je export JSON bez importu. Veřejný web obnovuje data po 15 sekundách. Před ostrým použitím je nutné otestovat celý turnaj a přístupová práva.
