from io import BytesIO

from django.core.files.storage import default_storage
from django.core.files.uploadedfile import SimpleUploadedFile
from django.urls import reverse
from django.test import TestCase
from PIL import Image
from rest_framework.test import APIClient

from .models import User


class ProfileImageViewTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            email="profile-image@example.com",
            password="Strong@123",
        )
        self.client.force_authenticate(user=self.user)
        self.url = reverse("profile_image")

    def tearDown(self):
        self.user.refresh_from_db()
        if self.user.profile_img:
            default_storage.delete(self.user.profile_img.name)

    @staticmethod
    def image_file(name="profile.png"):
        image = Image.new("RGB", (32, 32), color="royalblue")
        content = BytesIO()
        image.save(content, format="PNG")
        return SimpleUploadedFile(
            name,
            content.getvalue(),
            content_type="image/png",
        )

    def test_patch_updates_profile_image(self):
        response = self.client.patch(
            self.url,
            {"profile_image": self.image_file()},
            format="multipart",
        )

        self.assertEqual(response.status_code, 200)
        self.user.refresh_from_db()
        self.assertTrue(
            self.user.profile_img.name.startswith(f"profile/{self.user.id}/profile")
        )
        self.assertTrue(default_storage.exists(self.user.profile_img.name))
        self.assertIsNotNone(response.data["profile_img"])

    def test_put_replaces_profile_image(self):
        patch_response = self.client.patch(
            self.url,
            {"profile_image": self.image_file("first.png")},
            format="multipart",
        )
        self.assertEqual(patch_response.status_code, 200)
        self.user.refresh_from_db()
        first_name = self.user.profile_img.name

        response = self.client.put(
            self.url,
            {"profile_image": self.image_file("second.png")},
            format="multipart",
        )

        self.assertEqual(response.status_code, 200)
        self.user.refresh_from_db()
        new_name = self.user.profile_img.name
        self.assertTrue(new_name.startswith(f"profile/{self.user.id}/profile"))
        self.assertTrue(default_storage.exists(new_name))
        # Se o storage gerou um nome novo, o arquivo antigo deve ter sido removido.
        if new_name != first_name:
            self.assertFalse(default_storage.exists(first_name))

    def test_patch_requires_an_image(self):
        response = self.client.patch(self.url, {}, format="multipart")

        self.assertEqual(response.status_code, 400)
        self.assertIn("profile_image", response.data)

    def test_me_endpoint_reports_onboarding_flag_after_upload(self):
        self.client.patch(
            self.url,
            {"profile_image": self.image_file()},
            format="multipart",
        )
        response = self.client.get(reverse("me"))
        self.assertIn("onboarding_complete", response.data)

    def test_rejects_non_image_file(self):
        bogus = SimpleUploadedFile("x.png", b"not an image", content_type="image/png")
        response = self.client.patch(self.url, {"profile_image": bogus}, format="multipart")
        self.assertEqual(response.status_code, 400)

    def test_requires_authentication(self):
        self.client.force_authenticate(user=None)
        response = self.client.patch(self.url, {"profile_image": self.image_file()}, format="multipart")
        self.assertIn(response.status_code, (401, 403))
