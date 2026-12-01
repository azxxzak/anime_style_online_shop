# Production deploy

Одоо **B зам (Vercel + Neon + Vercel Blob)**-аар байршсан: https://anime-shop-tan.vercel.app (Vercel project `anime-shop`). Код хоёр замын аль алинд нь ажиллана:

- **A. Oracle Cloud Always Free VM** (Docker + Postgres + Caddy). Өөрийн сервер хэрэгтэй бол.
- **B. Vercel + Neon + Vercel Blob.** Одоо ашиглаж байгаа зам. Hobby багц арилжааны бус хэрэглээнд үнэгүй; худалдаа эхэлбэл Vercel Pro ($20/сар).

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

## B. Vercel + Neon + Vercel Blob (одоогийн)

Vercel-ийн үнэгүй Hobby багцыг арилжааны хэрэглээнд ашиглахыг зөвшөөрдөггүй. Худалдаа эхлэхэд Pro ($20/сар) хэрэгтэй. Neon, Blob эхний шатанд үнэгүй.

Одоогийн тохиргоо (`shop/` хавтас `vercel link`-ээр `anime-shop` project-той холбогдсон):

| Юу | Хаана |
|---|---|
| App | Vercel, бүс `sin1` (`shop/vercel.json`) |
| Өгөгдлийн сан | Neon (Vercel Marketplace, Singapore). `DATABASE_URL`, `DATABASE_URL_UNPOOLED`-ийг Vercel өөрөө тавьсан |
| Зураг | Vercel Blob store `anime-shop-images` (sin1). `BLOB_READ_WRITE_TOKEN`-ийг Vercel өөрөө тавьсан |
| Бусад env | `PAYLOAD_SECRET` (sensitive), `TRUST_PROXY_HOPS=1` |

### Дахин deploy хийх

Project нь GitHub repo `azxxzak/anime_style_online_shop`-той холбогдсон (Root Directory = `shop`). `main` руу push хийхэд production автоматаар шинэчлэгдэнэ. Бусад branch push хийхэд preview хаяг гарна.

```bash
git push
```

Vercel push бүрийн сүүлийн commit-ийн имэйлийг GitHub бүртгэлтэй тулгадаг. Таарахгүй бол deploy "Blocked" болно. Тиймээс энэ repo-д GitHub-ийн noreply имэйл тохируулсан (`git config user.email` → `…+azxxzak@users.noreply.github.com`).

Push хийлгүй гараар deploy хийх бол Root Directory = `shop` тул **repo-ийн үндсэн хавтаснаас** ажиллуулна (`shop/` дотроос биш):

```bash
vercel link --project anime-shop   # анх нэг удаа, үндсэн хавтсанд
vercel deploy --prod
```

Шинэ migration-ыг app асахдаа өөрөө ажиллуулна (`prodMigrations`). `.vercelignore` нь `shop.db`, `media/`, `.env`-ийг upload хийхээс сэргийлнэ.

### Анх тохируулсан алхмууд (дахин хийх шаардлагагүй)

1. `vercel project add anime-shop`, `vercel link --project anime-shop`
2. `vercel integration add neon` → Dashboard: Singapore, Free, prefix хоосон, Sensitive унтраалттай
3. `vercel blob store add anime-shop-images --region sin1` → project-той холбох
4. `PAYLOAD_SECRET`, `TRUST_PROXY_HOPS`-ийг `vercel env add`-аар
5. `vercel git connect https://github.com/azxxzak/anime_style_online_shop`, Dashboard → Settings → Build and Deployment → Root Directory = `shop`
5. Production env-ийг түр файлд татаж (`vercel env pull ФАЙЛ --environment production`), дараа нь:
   - `DATABASE_URL=$DATABASE_URL_UNPOOLED pnpm migrate`
   - `TARGET_DATABASE_URL=$DATABASE_URL_UNPOOLED BLOB_READ_WRITE_TOKEN=... pnpm copy-to-postgres`
   - Түр файлыг устгана

### R2 ашиглах бол

`BLOB_READ_WRITE_TOKEN`-ийг устгаж `S3_BUCKET`, `S3_ENDPOINT` (`https://<ACCOUNT_ID>.r2.cloudflarestorage.com`), `S3_REGION=auto`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`-ийг тавина. Bucket-ийн CORS (admin-аас шууд upload хийдэг):

```json
[{ "AllowedOrigins": ["https://ТАНЫ-ДОМЭЙН"], "AllowedMethods": ["PUT"], "AllowedHeaders": ["content-type", "content-length", "if-none-match"], "MaxAgeSeconds": 3600 }]
```

**Serverless-ийн хязгаар:** хурд хязгаарлалт, хаягийн cache, Nominatim-ийн 1 хүсэлт/сек хязгаар нь санах ойд хадгалагддаг тул instance бүрт тусдаа тоологдоно. Захиалга олширвол Redis (Upstash) руу шилжүүлнэ. A замд (нэг сервер) энэ асуудал байхгүй.
