#!/bin/bash
# GitHub'a push etmek için script (Windows için .bat versiyonu da var)

echo "🚀 GitHub'a push ediliyor..."

# Git durumunu kontrol et
if ! git rev-parse --git-dir > /dev/null 2>&1; then
    echo "❌ Git repository bulunamadı. Önce git init yapın."
    exit 1
fi

# Değişiklikleri ekle
echo "📦 Değişiklikler ekleniyor..."
git add .

# Commit yap
echo "💾 Commit yapılıyor..."
git commit -m "Vercel deployment ready - PostgreSQL migration completed"

# Remote kontrolü
if ! git remote | grep -q origin; then
    echo "🔗 Remote repository ekleniyor..."
    git remote add origin https://github.com/ozgeslan/OrderLab.git
fi

# Branch'i main olarak ayarla
git branch -M main

# Push et
echo "⬆️  GitHub'a push ediliyor..."
git push -u origin main

echo "✅ Push tamamlandı!"
echo "💡 Şimdi Vercel Dashboard'da environment variables'ları ekleyin ve deploy edin."
