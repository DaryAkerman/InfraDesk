output "frontend_id" {
  description = "Frontend web app resource ID"
  value       = module.webapp.all_linux_web_apps["frontend"].id
}

output "frontend_hostname" {
  description = "Frontend web app default hostname"
  value       = module.webapp.all_linux_web_apps["frontend"].default_hostname
}

output "backend_id" {
  description = "Backend web app resource ID"
  value       = module.webapp.all_linux_web_apps["backend"].id
}

output "backend_hostname" {
  description = "Backend web app default hostname"
  value       = module.webapp.all_linux_web_apps["backend"].default_hostname
}
