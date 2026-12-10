from django.conf import settings
from django.test import TestCase
from django.urls import reverse
from rest_framework.test import APIClient

from .models import Freelancer, Role, User


class AuthFlowTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            email="auth-flow@example.com",
            password="Strong@123",
        )

    def test_user_without_onboarding_is_marked_incomplete(self):
        self.client.force_authenticate(user=self.user)

        response = self.client.get(reverse("me"))

        self.assertEqual(response.status_code, 200)
        self.assertIsNone(response.data["role"])
        self.assertFalse(response.data["onboarding_complete"])

    def test_user_with_role_and_profile_is_marked_complete(self):
        role = Role.objects.get(role_name="freelancer")
        self.user.role = role
        self.user.save(update_fields=["role"])
        Freelancer.objects.create(user_id=self.user)
        self.client.force_authenticate(user=self.user)

        response = self.client.get(reverse("me"))

        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data["onboarding_complete"])

    def test_social_success_uses_session_and_redirects_incomplete_user(self):
        self.client.force_login(self.user)

        response = self.client.get(reverse("social_login_success"))

        self.assertRedirects(
            response,
            f"{settings.FRONTEND_URL}/register/complete",
            fetch_redirect_response=False,
        )
        self.assertIn("access_token", response.cookies)
        self.assertIn("refresh_token", response.cookies)
