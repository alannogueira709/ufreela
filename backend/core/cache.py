"""Cache Redis tolerante a falhas.

No projeto o cache so guarda contadores de rate limit (throttles do DRF e do
chat) e a chave do healthcheck. Perder esses dados por alguns minutos e
aceitavel; derrubar a API inteira porque o Redis caiu (ou foi apagado pelo
provedor) nao e. Por isso, erros de conexao viram "cache miss" e um warning
no log, em vez de uma excecao que vira HTTP 500.
"""

import logging

from django.core.cache.backends.base import DEFAULT_TIMEOUT
from django.core.cache.backends.redis import RedisCache
from redis.exceptions import RedisError

logger = logging.getLogger("django")


class ResilientRedisCache(RedisCache):
    def _fail_open(self, operation, default):
        logger.warning(
            "Redis indisponivel em cache.%s; seguindo sem cache.",
            operation,
            exc_info=True,
        )
        return default

    def get(self, key, default=None, version=None):
        try:
            return super().get(key, default, version)
        except RedisError:
            return self._fail_open("get", default)

    def get_many(self, keys, version=None):
        try:
            return super().get_many(keys, version)
        except RedisError:
            return self._fail_open("get_many", {})

    def has_key(self, key, version=None):
        try:
            return super().has_key(key, version)
        except RedisError:
            return self._fail_open("has_key", False)

    def set(self, key, value, timeout=DEFAULT_TIMEOUT, version=None):
        try:
            return super().set(key, value, timeout, version)
        except RedisError:
            return self._fail_open("set", None)

    def set_many(self, data, timeout=DEFAULT_TIMEOUT, version=None):
        try:
            return super().set_many(data, timeout, version)
        except RedisError:
            return self._fail_open("set_many", [])

    def add(self, key, value, timeout=DEFAULT_TIMEOUT, version=None):
        try:
            return super().add(key, value, timeout, version)
        except RedisError:
            # True = "a chave e nova", o que libera o rate limit do chat.
            return self._fail_open("add", True)

    def incr(self, key, delta=1, version=None):
        try:
            return super().incr(key, delta, version)
        except RedisError:
            return self._fail_open("incr", delta)

    def touch(self, key, timeout=DEFAULT_TIMEOUT, version=None):
        try:
            return super().touch(key, timeout, version)
        except RedisError:
            return self._fail_open("touch", False)

    def delete(self, key, version=None):
        try:
            return super().delete(key, version)
        except RedisError:
            return self._fail_open("delete", False)
