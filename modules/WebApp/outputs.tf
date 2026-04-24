# Linux Service Plans
output "linux_service_plans" {
  description = "Map of Linux service plans"
  value = {
    for k, v in azurerm_service_plan.linux : k => {
      id                  = v.id
      name                = v.name
      location            = v.location
      resource_group_name = v.resource_group_name
      sku_name            = v.sku_name
    }
  }
}

# Windows Service Plans
output "windows_service_plans" {
  description = "Map of Windows service plans"
  value = {
    for k, v in azurerm_service_plan.windows : k => {
      id                  = v.id
      name                = v.name
      location            = v.location
      resource_group_name = v.resource_group_name
      sku_name            = v.sku_name
    }
  }
}

# Linux Web Apps - Code
output "linux_web_apps_code" {
  description = "Map of Linux code-based web apps"
  value = {
    for k, v in azurerm_linux_web_app.code : k => {
      id                          = v.id
      name                        = v.name
      default_hostname            = v.default_hostname
      outbound_ip_addresses       = v.outbound_ip_addresses
      possible_outbound_ip_addresses = v.possible_outbound_ip_addresses
      identity                    = v.identity
      custom_domain_verification_id = v.custom_domain_verification_id
    }
  }
}

# Linux Web Apps - Container
output "linux_web_apps_container" {
  description = "Map of Linux container-based web apps"
  value = {
    for k, v in azurerm_linux_web_app.container : k => {
      id                          = v.id
      name                        = v.name
      default_hostname            = v.default_hostname
      outbound_ip_addresses       = v.outbound_ip_addresses
      possible_outbound_ip_addresses = v.possible_outbound_ip_addresses
      identity                    = v.identity
      custom_domain_verification_id = v.custom_domain_verification_id
    }
  }
}

# Windows Web Apps - Code
output "windows_web_apps_code" {
  description = "Map of Windows code-based web apps"
  value = {
    for k, v in azurerm_windows_web_app.code : k => {
      id                          = v.id
      name                        = v.name
      default_hostname            = v.default_hostname
      outbound_ip_addresses       = v.outbound_ip_addresses
      possible_outbound_ip_addresses = v.possible_outbound_ip_addresses
      identity                    = v.identity
      custom_domain_verification_id = v.custom_domain_verification_id
    }
  }
}

# Windows Web Apps - Container
output "windows_web_apps_container" {
  description = "Map of Windows container-based web apps"
  value = {
    for k, v in azurerm_windows_web_app.container : k => {
      id                          = v.id
      name                        = v.name
      default_hostname            = v.default_hostname
      outbound_ip_addresses       = v.outbound_ip_addresses
      possible_outbound_ip_addresses = v.possible_outbound_ip_addresses
      identity                    = v.identity
      custom_domain_verification_id = v.custom_domain_verification_id
    }
  }
}

# Combined outputs for easier access
output "all_linux_web_apps" {
  description = "All Linux web apps (code and container)"
  value = merge(
    {
      for k, v in azurerm_linux_web_app.code : k => {
        id                          = v.id
        name                        = v.name
        default_hostname            = v.default_hostname
        outbound_ip_addresses       = v.outbound_ip_addresses
        possible_outbound_ip_addresses = v.possible_outbound_ip_addresses
        identity                    = v.identity
        publish_method              = "code"
      }
    },
    {
      for k, v in azurerm_linux_web_app.container : k => {
        id                          = v.id
        name                        = v.name
        default_hostname            = v.default_hostname
        outbound_ip_addresses       = v.outbound_ip_addresses
        possible_outbound_ip_addresses = v.possible_outbound_ip_addresses
        identity                    = v.identity
        publish_method              = "container"
      }
    }
  )
}

output "all_windows_web_apps" {
  description = "All Windows web apps (code and container)"
  value = merge(
    {
      for k, v in azurerm_windows_web_app.code : k => {
        id                          = v.id
        name                        = v.name
        default_hostname            = v.default_hostname
        outbound_ip_addresses       = v.outbound_ip_addresses
        possible_outbound_ip_addresses = v.possible_outbound_ip_addresses
        identity                    = v.identity
        publish_method              = "code"
      }
    },
    {
      for k, v in azurerm_windows_web_app.container : k => {
        id                          = v.id
        name                        = v.name
        default_hostname            = v.default_hostname
        outbound_ip_addresses       = v.outbound_ip_addresses
        possible_outbound_ip_addresses = v.possible_outbound_ip_addresses
        identity                    = v.identity
        publish_method              = "container"
      }
    }
  )
}

# Web App IDs
output "linux_web_app_ids" {
  description = "Map of Linux Web App IDs"
  value = merge(
    { for k, v in azurerm_linux_web_app.code : k => v.id },
    { for k, v in azurerm_linux_web_app.container : k => v.id }
  )
}

output "windows_web_app_ids" {
  description = "Map of Windows Web App IDs"
  value = merge(
    { for k, v in azurerm_windows_web_app.code : k => v.id },
    { for k, v in azurerm_windows_web_app.container : k => v.id }
  )
}

output "all_web_app_ids" {
  description = "All Web App IDs (Linux and Windows)"
  value = merge(
    { for k, v in azurerm_linux_web_app.code : k => v.id },
    { for k, v in azurerm_linux_web_app.container : k => v.id },
    { for k, v in azurerm_windows_web_app.code : k => v.id },
    { for k, v in azurerm_windows_web_app.container : k => v.id }
  )
}
