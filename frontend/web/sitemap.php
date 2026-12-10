<?php
// Dynamic Sitemap Generator for DC NEET Counselling
header('Content-Type: application/xml; charset=utf-8');

$supabase_url = 'https://rlqmdylbzapyepuwncwt.supabase.co';
$supabase_key = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJscW1keWxiemFweWVwdXduY3d0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYyNTcwNzYsImV4cCI6MjA5MTgzMzA3Nn0.oNNK1pwLnykQlNfUkw7IdB-ZBkKDoWxszsKDSIjsLeo';

echo '<?xml version="1.0" encoding="UTF-8"?>' . "\n";
echo '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' . "\n";

$base_url = 'https://dcneetcounselling.com';

// Core Application Pages
$core_pages = [
    '/' => '1.0',
    '/colleges' => '0.9',
    '/blog' => '0.9',
    '/predictor' => '0.8',
    '/preference-maker' => '0.8',
    '/counselling' => '0.8',
    '/ebooks' => '0.8',
    '/news' => '0.7',
    '/about' => '0.6',
    '/contact' => '0.6',
    '/terms' => '0.3',
    '/privacy-policy' => '0.3',
    '/refund-policy' => '0.3'
];

foreach ($core_pages as $path => $priority) {
    echo "  <url>\n";
    echo "    <loc>{$base_url}{$path}</loc>\n";
    echo "    <changefreq>daily</changefreq>\n";
    echo "    <priority>{$priority}</priority>\n";
    echo "  </url>\n";
}

// Fetch published blogs from Supabase REST API
$ch = curl_init("{$supabase_url}/rest/v1/blog_posts?select=slug,updated_at,created_at&is_published=eq.true");
curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
curl_setopt($ch, CURLOPT_HTTPHEADER, [
    "apikey: {$supabase_key}",
    "Authorization: Bearer {$supabase_key}"
]);
$response = curl_exec($ch);
curl_close($ch);

if ($response) {
    $blogs = json_decode($response, true);
    if (is_array($blogs)) {
        foreach ($blogs as $blog) {
            if (!empty($blog['slug'])) {
                // Prefer updated_at, fallback to created_at
                $date_str = !empty($blog['updated_at']) ? $blog['updated_at'] : $blog['created_at'];
                $lastmod = substr($date_str, 0, 10);
                
                echo "  <url>\n";
                echo "    <loc>{$base_url}/blog/" . htmlspecialchars($blog['slug']) . "</loc>\n";
                if ($lastmod) {
                    echo "    <lastmod>{$lastmod}</lastmod>\n";
                }
                echo "    <changefreq>weekly</changefreq>\n";
                echo "    <priority>0.7</priority>\n";
                echo "  </url>\n";
            }
        }
    }
}

// Fetch published colleges from Supabase REST API
$ch_col = curl_init("{$supabase_url}/rest/v1/college_information?select=slug,updated_at,created_at&publication_status=eq.published");
curl_setopt($ch_col, CURLOPT_RETURNTRANSFER, true);
curl_setopt($ch_col, CURLOPT_HTTPHEADER, [
    "apikey: {$supabase_key}",
    "Authorization: Bearer {$supabase_key}"
]);
$col_response = curl_exec($ch_col);
curl_close($ch_col);

if ($col_response) {
    $colleges = json_decode($col_response, true);
    if (is_array($colleges)) {
        foreach ($colleges as $col) {
            if (!empty($col['slug'])) {
                $c_date = !empty($col['updated_at']) ? $col['updated_at'] : $col['created_at'];
                $c_lastmod = substr($c_date, 0, 10);
                echo "  <url>\n";
                echo "    <loc>{$base_url}/colleges/" . htmlspecialchars($col['slug']) . "</loc>\n";
                if ($c_lastmod) {
                    echo "    <lastmod>{$c_lastmod}</lastmod>\n";
                }
                echo "    <changefreq>weekly</changefreq>\n";
                echo "    <priority>0.8</priority>\n";
                echo "  </url>\n";
            }
        }
    }
}

echo '</urlset>';
?>
