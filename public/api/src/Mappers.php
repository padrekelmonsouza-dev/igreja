<?php
declare(strict_types=1);

final class ApiMappers
{
    private static function decodeJson(?string $raw, array $fallback = []): array
    {
        if (!$raw) {
            return $fallback;
        }
        $decoded = json_decode($raw, true);
        return is_array($decoded) ? $decoded : $fallback;
    }

    public static function menu(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'location' => $row['location'],
            'parentId' => $row['parent_id'] !== null ? (int) $row['parent_id'] : null,
            'label' => $row['label'],
            'href' => $row['href'],
            'icon' => $row['icon'],
            'openInNewTab' => (bool) $row['open_in_new_tab'],
            'sortOrder' => (int) $row['sort_order'],
            'visible' => (bool) $row['visible'],
        ];
    }

    public static function page(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'path' => $row['path'],
            'kicker' => $row['kicker'],
            'title' => $row['title'],
            'intro' => $row['intro'],
            'description' => $row['description'],
            'coverImage' => $row['cover_image'],
            'category' => $row['category'],
            'sections' => self::decodeJson($row['sections_json'] ?? '[]'),
            'related' => self::decodeJson($row['related_json'] ?? '[]'),
            'published' => (bool) $row['published'],
            'sortOrder' => (int) $row['sort_order'],
            'updatedAt' => $row['updated_at'] ?? null,
        ];
    }

    public static function clergy(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'slug' => $row['slug'],
            'name' => $row['name'],
            'role' => $row['role'],
            'category' => $row['category'],
            'image' => $row['image'],
            'summary' => $row['summary'],
            'facts' => self::decodeJson($row['facts_json'] ?? '[]'),
            'sections' => self::decodeJson($row['sections_json'] ?? '[]'),
            'gallery' => self::decodeJson($row['gallery_json'] ?? '[]'),
            'timeline' => self::decodeJson($row['timeline_json'] ?? '[]'),
            'sortOrder' => (int) $row['sort_order'],
            'visible' => (bool) $row['visible'],
        ];
    }

    public static function community(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'slug' => $row['slug'],
            'name' => $row['name'],
            'city' => $row['city'],
            'state' => $row['state'],
            'stateName' => $row['state_name'],
            'address' => $row['address'],
            'cep' => $row['cep'],
            'phone' => $row['phone'],
            'whatsapp' => $row['whatsapp'],
            'email' => $row['email'],
            'clergy' => $row['clergy'],
            'clergyHref' => $row['clergy_href'],
            'patron' => $row['patron'],
            'scheduleNote' => $row['schedule_note'],
            'photos' => self::decodeJson($row['photos_json'] ?? '[]'),
            'mapsQuery' => $row['maps_query'],
            'summary' => $row['summary'],
            'pendingOfficial' => self::decodeJson($row['pending_official_json'] ?? '[]'),
            'sortOrder' => (int) $row['sort_order'],
            'visible' => (bool) $row['visible'],
        ];
    }

    public static function catalog(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'kind' => $row['kind'],
            'slug' => $row['slug'],
            'category' => $row['category'],
            'title' => $row['title'],
            'summary' => $row['summary'],
            'body' => self::decodeJson($row['body_json'] ?? '[]'),
            'href' => $row['href'],
            'image' => $row['image'],
            'eventDate' => $row['event_date'],
            'author' => $row['author'],
            'youtubeId' => $row['youtube_id'],
            'fileUrl' => $row['file_url'],
            'featured' => (bool) $row['featured'],
            'sortOrder' => (int) $row['sort_order'],
            'visible' => (bool) $row['visible'],
        ];
    }

    public static function faq(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'question' => $row['question'],
            'answer' => $row['answer'],
            'href' => $row['href'],
            'sortOrder' => (int) $row['sort_order'],
            'visible' => (bool) $row['visible'],
        ];
    }

    public static function glossary(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'term' => $row['term'],
            'definition' => $row['definition'],
            'href' => $row['href'],
            'sortOrder' => (int) $row['sort_order'],
            'visible' => (bool) $row['visible'],
        ];
    }

    public static function storeCategory(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'slug' => $row['slug'],
            'label' => $row['label'],
            'sortOrder' => (int) $row['sort_order'],
        ];
    }

    public static function storeProduct(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'slug' => $row['slug'],
            'name' => $row['name'],
            'subtitle' => $row['subtitle'],
            'category' => $row['category'],
            'badge' => $row['badge'],
            'image' => $row['image'],
            'price' => $row['price'] !== null ? (float) $row['price'] : null,
            'summary' => $row['summary'],
            'description' => self::decodeJson($row['description_json'] ?? '[]'),
            'details' => self::decodeJson($row['details_json'] ?? '[]'),
            'active' => (bool) $row['active'],
            'sortOrder' => (int) $row['sort_order'],
        ];
    }

    public static function prayerRequest(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'name' => $row['name'],
            'city' => $row['city'],
            'request' => $row['request'],
            'publicId' => (bool) $row['public_id'],
            'status' => $row['status'],
            'createdAt' => $row['created_at'],
        ];
    }

    public static function vocational(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'name' => $row['name'],
            'whatsapp' => $row['whatsapp'],
            'phone' => $row['phone'],
            'email' => $row['email'],
            'message' => $row['message'],
            'status' => $row['status'],
            'createdAt' => $row['created_at'],
        ];
    }

    public static function user(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'name' => $row['name'],
            'email' => $row['email'],
            'role' => $row['role'],
            'active' => (bool) $row['active'],
            'lastLoginAt' => $row['last_login_at'],
            'createdAt' => $row['created_at'],
        ];
    }

    public static function prayer(array $row): array
    {
        return self::prayerRequest($row);
    }

    public static function auditLog(array $row): array
    {
        return self::audit($row);
    }

    public static function audit(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'userId' => $row['user_id'] !== null ? (int) $row['user_id'] : null,
            'userName' => $row['user_name'],
            'action' => $row['action'],
            'entityType' => $row['entity_type'],
            'entityId' => $row['entity_id'],
            'details' => $row['details'],
            'createdAt' => $row['created_at'],
        ];
    }
}
