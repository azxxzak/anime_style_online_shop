# Production deploy

Код бэлэн, гэхдээ хараахан deploy хийгээгүй. Хоёр замын аль алинд нь ажиллана:

- **A. Үнэгүй: Oracle Cloud Always Free VM** (Docker + Postgres + Caddy). Энэ баримтын гол зам.
- **B. Vercel + Neon + Cloudflare R2.** Арилжааны хэрэглээнд Vercel Pro $20/сар. Доод хэсэгт заавар бий.

Next.js (дэлгүүр) болон Payload CMS (admin, API) нэг app тул нэг газар байршуулна. Локал дээр `shop.db` (SQLite) хэвээр ажиллана.

---

## A. Oracle Cloud Always Free (үнэгүй)

Нэг сервер дээр гурван container ажиллана (`shop/deploy/docker-compose.yml`):

| Container | Үүрэг |
|---|---|
| `caddy` | 80/443 порт, HTTPS сертификатыг автоматаар авна (Let's Encrypt) |
| `app` | Дэлгүүр + admin. Зураг `media` volume-д хадгалагдана |
| `db` | Postgres. Зөвхөн серверийн дотор нээлттэй |

Шинэ migration-ыг app асахдаа өөрөө ажиллуулна.

### Юу нь үнэгүй, юу нь үнэгүй биш вэ

- **Сервер:** Always Free хязгаар дотор үнэгүй. Ampere A1 нийт 4 CPU, 24GB RAM, 200GB диск.
- **Домэйн:** жилд ~$10-аас дээш (.mn илүү үнэтэй). Туршихад домэйн худалдаж авахгүйгээр `<IP-зураастай>.sslip.io` хаяг ашиглаж болно (жишээ нь `152-70-1-2.sslip.io`).
- **Эрсдэл:**
  - Oracle бүртгүүлэхэд карт шаарддаг (баталгаажуулалтад ашиглана).
  - Oracle-ийн дүрмээр бага ачаалалтай (idle) Always Free серверийг буцааж авч болно. Pay As You Go руу шилжүүлбэл ихэвчлэн ийм зүйл болдоггүй бөгөөд үнэгүй хязгаар дотор төлбөр гарахгүй. Шилжүүлсэн бол Budget alert ($1) тавина.
  - Тиймээс **backup-ийг заавал тохируулна** (доор).

### 1. Сервер үүсгэх

1. oracle.com/cloud/free дээр бүртгүүлнэ. **Home region**-ийг дараа нь солих боломжгүй. Монголд ойр бүс сонгоно: Seoul, Chuncheon, Tokyo, Osaka.
2. Compute > Instances > Create:
   - Image: **Ubuntu 24.04**
   - Shape: **VM.Standard.A1.Flex**, 2 OCPU / 12GB (үнэгүй хязгаар дотор)
   - SSH key: өөрийн public key (`~/.ssh/id_ed25519.pub`)

   "Out of capacity" алдаа гарвал хэсэг хугацааны дараа дахин оролдох эсвэл өөр availability domain сонгоно.
3. Networking > Virtual Cloud Network > Security List > Ingress rule: `0.0.0.0/0`, TCP **80** болон **443**.
4. Сервер рүү нэвтэрч (`ssh ubuntu@IP`) Ubuntu-ийн firewall-д мөн портуудыг нээнэ:

```bash
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80 -j ACCEPT && sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT && sudo netfilter-persistent save
```

5. Docker суулгана (суусны дараа гарч дахин нэвтэрнэ):

```bash
curl -fsSL https://get.docker.com | sudo sh && sudo usermod -aG docker ubuntu
```

6. Домэйнтэй бол DNS-д `A` record → серверийн IP. Домэйнгүй бол `IP.sslip.io` ашиглана.

### 2. Анхны deploy (локал компьютерээс, `shop/` хавтсанд)

Кодыг сервер рүү хуулна. Эхний удаа `.env` байхгүй гэж зогсох нь хэвийн:

```bash
deploy/deploy.sh ubuntu@СЕРВЕР_IP
```

Сервер дээр тохиргоог үүсгэнэ:

```bash
ssh ubuntu@СЕРВЕР_IP 'cd anime-shop/deploy && cp .env.example .env && sed -i "s/^POSTGRES_PASSWORD=.*/POSTGRES_PASSWORD=$(openssl rand -hex 24)/; s/^PAYLOAD_SECRET=.*/PAYLOAD_SECRET=$(openssl rand -hex 32)/" .env && nano .env'
```

`nano`-д зөвхөн `DOMAIN`-ийг өөрийн домэйн эсвэл `sslip.io` хаягаар солиод хадгална. Дараа нь дахин deploy хийнэ. Сервер дээр image build хийгдэнэ (хэдэн минут):

```bash
deploy/deploy.sh ubuntu@СЕРВЕР_IP
```

`https://ДОМЭЙН`-ийг нэг удаа нээнэ. Ингэхэд өгөгдлийн сангийн хүснэгтүүд үүснэ.

### 3. Локал өгөгдлийг хуулах (нэг удаа, шууд дараа нь)

```bash
deploy/copy-data.sh ubuntu@СЕРВЕР_IP
```

- Бараа, ангилал, хэмжээний хүснэгт, дэлгүүрийн тохиргоо, ажилтны бүртгэл, зургийг SSH tunnel-ээр хуулна.
- Admin-д локалтай ижил нууц үгээр нэвтэрнэ.
- Захиалга, хэрэглэгчийг хуулахгүй (локалынх туршилтын өгөгдөл). Хуулах бол `--with-orders` нэмнэ.
- Серверийн өгөгдлийн сан хоосон биш бол хуулахаас татгалзана.

Хуулахгүй бол `https://ДОМЭЙН/admin` руу орж эхний ажилтныг үүсгэнэ.

### 4. Backup (заавал)

Сервер дээр өдөр бүр 03:30-д Postgres dump болон зургийн архив хийнэ. 14 хоногийнхыг `~/backups`-д хадгална:

```bash
ssh ubuntu@СЕРВЕР_IP '(crontab -l 2>/dev/null; echo "30 3 * * * \$HOME/anime-shop/deploy/backup.sh >> \$HOME/backups/backup.log 2>&1") | crontab - && mkdir -p ~/backups'
```

Сервер алга болсон ч өгөгдөл үлдэхийн тулд долоо хоногт нэг удаа локал руу татна. `shop/backups/`-д хадгалагдах бөгөөд git-д орохгүй:

```bash
deploy/pull-backups.sh ubuntu@СЕРВЕР_IP
```

**Сэргээх** (шинэ сервер дээр deploy хийсний дараа):

```bash
cat db-ОГНОО.dump | ssh ubuntu@IP 'cd anime-shop/deploy && docker compose exec -T db pg_restore -U shop -d shop --clean --if-exists --no-owner'
```

```bash
cat media-ОГНОО.tar.gz | ssh ubuntu@IP 'cd anime-shop/deploy && docker compose exec -T app tar -C /data/media -xzf -'
```

### 5. Дараа нь шинэчлэх

Код өөрчилсний дараа локалаас:

```bash
deploy/deploy.sh ubuntu@СЕРВЕР_IP
```

Өгөгдөл, зураг, `.env` хөндөгдөхгүй.

Collection-д талбар нэмсэн бол эхлээд migration үүсгэнэ ("Schema өөрчлөх" хэсгийг үзнэ үү). Дараагийн deploy-д app асахдаа migration-ыг өөрөө ажиллуулна.

### Шалгах жагсаалт

- [ ] `https://ДОМЭЙН` нээгдэж, `http://` нь `https://` руу шилжиж байна
- [ ] Бараа, зураг харагдаж байна. `/admin`-д нэвтэрч бараа засах, шинэ зураг upload хийх
- [ ] Бүртгүүлэх, захиалга өгөх (газрын зураг, хаяг автоматаар бөглөгдөх)
- [ ] Admin > Дэлгүүрийн тохиргоо: жинхэнэ банкны данс, хүргэлтийн бүс, холбоо барих мэдээлэл (одоо DEMO утгатай)
- [ ] DEMO бараануудыг устгах эсвэл ноорог болгох
- [ ] Backup cron ажиллаж байна: маргааш нь `~/backups/backup.log`-ийг шалгана

---

## Schema өөрчлөх (хоёр замд адил)

Collection-д талбар нэмэх гэх мэт өөрчлөлтийн дараа migration үүсгэж commit хийнэ. Түр зуурын локал Postgres хангалттай:

```bash
docker run -d --name pg-mig -e POSTGRES_PASSWORD=x -p 55432:5432 postgres:17-alpine
```

```bash
DATABASE_URL=postgres://postgres:x@localhost:55432/postgres pnpm migrate && DATABASE_URL=postgres://postgres:x@localhost:55432/postgres pnpm payload migrate:create талбар-нэмэв
```

---

## B. Vercel + Neon + Cloudflare R2

Vercel-ийн үнэгүй Hobby багцыг арилжааны хэрэглээнд ашиглахыг зөвшөөрдөггүй. Худалдаа эхлэхэд Pro ($20/сар) хэрэгтэй. Neon болон R2 эхний шатанд үнэгүй.

1. **GitHub:** repo-г private GitHub repo руу push хийнэ.
2. **Neon:** project үүсгэнэ (бүс: AWS Singapore). Хоёр URL хэрэгтэй:
   - **Pooled** (`-pooler`): Vercel-д
   - **Direct:** migration болон хуулахад
3. **R2:**
   - Bucket үүсгэнэ (public access хэрэггүй).
   - Зөвхөн энэ bucket-д Object Read & Write token үүсгэнэ.
   - CORS тохируулна (admin-аас зураг шууд bucket руу upload хийдэг):

```json
[{ "AllowedOrigins": ["https://ТАНЫ-ДОМЭЙН"], "AllowedMethods": ["PUT"], "AllowedHeaders": ["content-type", "content-length", "if-none-match"], "MaxAgeSeconds": 3600 }]
```

4. **Өгөгдөл хуулах** (локалаас, `shop/`):

```bash
DATABASE_URL='<Neon direct>' pnpm migrate
```

```bash
TARGET_DATABASE_URL='<Neon direct>' S3_BUCKET=... S3_ENDPOINT=https://<ACCOUNT_ID>.r2.cloudflarestorage.com S3_ACCESS_KEY_ID=... S3_SECRET_ACCESS_KEY=... pnpm copy-to-postgres
```

5. **Vercel:**
   - Root Directory: `shop`
   - Build Command: `pnpm build:deploy`
   - Function Region: `sin1`
   - Environment Variables:
     - `DATABASE_URL` (pooled)
     - `PAYLOAD_SECRET` (`openssl rand -hex 32`)
     - `TRUST_PROXY_HOPS=1`
     - `S3_BUCKET`, `S3_ENDPOINT`, `S3_REGION=auto`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`

**Serverless-ийн хязгаар:** хурд хязгаарлалт, хаягийн cache, Nominatim-ийн 1 хүсэлт/сек хязгаар нь санах ойд хадгалагддаг тул instance бүрт тусдаа тоологдоно. Захиалга олширвол Redis (Upstash) руу шилжүүлнэ. A замд (нэг сервер) энэ асуудал байхгүй.
