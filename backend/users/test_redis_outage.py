from django.core.cache import cache
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

DEAD_REDIS = {
    "default": {
        "BACKEND": "core.cache.ResilientRedisCache",
        # .invalid nunca resolve (RFC 2606): mesmo erro do Upstash apagado.
        "LOCATION": "redis://redis-apagado.invalid:6379/0",
        "OPTIONS": {"socket_connect_timeout": 1, "socket_timeout": 1},
    }
}


@override_settings(CACHES=DEAD_REDIS)
class RedisOutageTests(TestCase):
    def setUp(self):
        self.client = APIClient()

    def test_healthcheck_responds_and_reports_redis_error(self):
        response = self.client.get("/api/health/")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["database"], "ok")
        self.assertEqual(response.data["redis"], "error: unexpected value")
        self.assertEqual(response.data["status"], "ok")

    def test_throttled_endpoint_does_not_500_when_redis_is_down(self):
        response = self.client.get("/api/auth/csrf/")

        self.assertEqual(response.status_code, 200)

    def test_cache_operations_fail_open(self):
        self.assertIsNone(cache.get("x"))
        self.assertEqual(cache.get("x", "padrao"), "padrao")
        self.assertTrue(cache.add("x", 1, timeout=5))
        self.assertEqual(cache.incr("x"), 1)
        cache.set("x", 1)
        cache.delete("x")
