# Azure Web App Terraform Module

This Terraform module creates Azure App Services (Web Apps) with support for:
- **Linux-based** and **Windows-based** Web Apps
- **Code-based** and **Container-based** deployments
- Optional Private Endpoint creation
- Managed Identity support
- Comprehensive configuration options

## Features

✅ **Dual OS Support** - Separate resources for Linux and Windows Web Apps  
✅ **Flexible Publishing** - Choose between code or container deployments  
✅ **Private Endpoint Support** - Creates private endpoints when public access is disabled  
✅ **Managed Identity** - System or User-assigned identity support  
✅ **Security Features** - IP restrictions, CORS, HTTPS enforcement, TLS settings  
✅ **Health Checks** - Built-in health check configuration  
✅ **VNet Integration** - Route all traffic through VNet  
✅ **Container Registry** - Support for ACR with managed identity  

## Usage

### Example 1: Linux Web App with Code Deployment

```hcl
module "web_apps" {
  source = "./terraform-webapp-module"

  linux_web_apps = {
    api_app = {
      name                = "my-api-app"
      location            = "East US"
      resource_group_name = "my-rg"
      service_plan_name   = "my-api-plan"
      sku_name            = "P1v3"
      publish_method      = "code"
      
      site_config = {
        always_on              = true
        minimum_tls_version    = "1.2"
        health_check_path      = "/health"
        vnet_route_all_enabled = true
        
        application_stack = {
          node_version = "18-lts"
        }
      }
      
      app_settings = {
        "NODE_ENV" = "production"
        "API_KEY"  = "secret-value"
      }
      
      identity = {
        type = "SystemAssigned"
      }
      
      tags = {
        Environment = "Production"
      }
    }
  }

  common_tags = {
    ManagedBy = "Terraform"
  }
}
```

### Example 2: Linux Web App with Container + Private Endpoint

```hcl
module "web_apps" {
  source = "./terraform-webapp-module"

  linux_web_apps = {
    container_app = {
      name                = "my-container-app"
      location            = "East US"
      resource_group_name = "my-rg"
      service_plan_name   = "my-container-plan"
      sku_name            = "P1v3"
      publish_method      = "container"
      public_network_access_enabled = false
      private_endpoint_subnet_id    = azurerm_subnet.private_endpoints.id
      private_endpoint_name         = "pe-my-container-app"
      private_service_connection_name = "psc-my-container-app"
      
      site_config = {
        always_on                               = true
        container_registry_use_managed_identity = true
        
        application_stack = {
          docker_image_name   = "myapp:latest"
          docker_registry_url = "https://myacr.azurecr.io"
        }
      }
      
      identity = {
        type = "SystemAssigned"
      }
    }
  }
}
```

### Example 3: Windows Web App with .NET

```hcl
module "web_apps" {
  source = "./terraform-webapp-module"

  windows_web_apps = {
    dotnet_app = {
      name                = "my-dotnet-app"
      location            = "East US"
      resource_group_name = "my-rg"
      service_plan_name   = "my-dotnet-plan"
      sku_name            = "P1v3"
      publish_method      = "code"
      
      site_config = {
        always_on           = true
        minimum_tls_version = "1.2"
        http2_enabled       = true
        
        application_stack = {
          current_stack  = "dotnet"
          dotnet_version = "v8.0"
        }
        
        ip_restrictions = [
          {
            name       = "allow-office"
            priority   = 100
            action     = "Allow"
            ip_address = "203.0.113.0/24"
          }
        ]
      }
      
      connection_strings = [
        {
          name  = "DefaultConnection"
          type  = "SQLAzure"
          value = "Server=tcp:myserver.database.windows.net,1433;..."
        }
      ]
      
      identity = {
        type = "SystemAssigned"
      }
    }
  }
}
```

### Example 4: Multiple Web Apps (Mixed)

```hcl
module "web_apps" {
  source = "./terraform-webapp-module"

  # Linux Apps
  linux_web_apps = {
    nodejs_app = {
      name                = "nodejs-app"
      location            = "East US"
      resource_group_name = "my-rg"
      service_plan_name   = "linux-plan"
      sku_name            = "P1v3"
      publish_method      = "code"
      
      site_config = {
        application_stack = {
          node_version = "18-lts"
        }
      }
    }
    
    python_api = {
      name                = "python-api"
      location            = "East US"
      resource_group_name = "my-rg"
      service_plan_name   = "python-plan"
      sku_name            = "P1v3"
      publish_method      = "code"
      
      site_config = {
        application_stack = {
          python_version = "3.11"
        }
      }
    }
    
    docker_app = {
      name                = "docker-app"
      location            = "East US"
      resource_group_name = "my-rg"
      service_plan_name   = "docker-plan"
      sku_name            = "P1v3"
      publish_method      = "container"
      
      site_config = {
        application_stack = {
          docker_image_name   = "nginx:latest"
          docker_registry_url = "https://index.docker.io"
        }
      }
    }
  }

  # Windows Apps
  windows_web_apps = {
    aspnet_app = {
      name                = "aspnet-app"
      location            = "East US"
      resource_group_name = "my-rg"
      service_plan_name   = "windows-plan"
      sku_name            = "P1v3"
      publish_method      = "code"
      
      site_config = {
        application_stack = {
          current_stack  = "dotnet"
          dotnet_version = "v6.0"
        }
      }
    }
  }

  common_tags = {
    Environment = "Production"
    ManagedBy   = "Terraform"
  }
}
```

## Inputs

| Name | Description | Type | Default | Required |
|------|-------------|------|---------|----------|
| linux_web_apps | Map of Linux Web Apps to create | `map(object)` | `{}` | no |
| windows_web_apps | Map of Windows Web Apps to create | `map(object)` | `{}` | no |
| common_tags | Common tags to apply to all resources | `map(string)` | `{}` | no |

### Web App Object Structure

```hcl
{
  name                = string       # Web App name (must be globally unique)
  location            = string       # Azure region
  resource_group_name = string       # Resource group name
  service_plan_name   = string       # App Service Plan name
  sku_name            = string       # SKU (e.g., B1, P1v3, S1)
  publish_method      = string       # "code" or "container"
  https_only          = bool         # Enforce HTTPS (default: true)
  public_network_access_enabled = bool  # Enable public access (default: true)
  tags                = map(string)  # Resource-specific tags
  
  site_config = {
    always_on              = bool     # Keep app loaded (default: true)
    ftps_state             = string   # FTP state (default: "Disabled")
    http2_enabled          = bool     # Enable HTTP/2 (default: true)
    minimum_tls_version    = string   # TLS version (default: "1.2")
    vnet_route_all_enabled = bool     # Route all traffic via VNet
    health_check_path      = string   # Health check endpoint
    health_check_eviction_time_in_min = number
    
    # Container-specific
    container_registry_use_managed_identity = bool
    container_registry_managed_identity_client_id = string
    
    application_stack = {
      # Linux Code options
      dotnet_version      = string  # "7.0", "8.0"
      java_version        = string  # "11", "17", "21"
      node_version        = string  # "18-lts", "20-lts"
      php_version         = string  # "8.1", "8.2"
      python_version      = string  # "3.10", "3.11"
      ruby_version        = string  # "2.7", "3.1"
      
      # Windows Code options
      current_stack       = string  # "dotnet", "node", "java"
      dotnet_version      = string
      dotnet_core_version = string
      
      # Container options
      docker_image_name        = string
      docker_registry_url      = string
      docker_registry_username = string
      docker_registry_password = string
    }
    
    cors = {
      allowed_origins     = list(string)
      support_credentials = bool
    }
    
    ip_restrictions = [
      {
        name                      = string
        priority                  = number
        action                    = string  # "Allow" or "Deny"
        ip_address                = string
        virtual_network_subnet_id = string
        service_tag               = string
      }
    ]
  }
  
  app_settings = map(string)  # Application settings (environment variables)
  
  connection_strings = [
    {
      name  = string  # Connection string name
      type  = string  # SQLAzure, SQLServer, MySQL, PostgreSQL, etc.
      value = string  # Connection string value
    }
  ]
  
  identity = {
    type         = string        # "SystemAssigned" or "UserAssigned"
    identity_ids = list(string)  # For UserAssigned
  }
}
```

## Outputs

| Name | Description |
|------|-------------|
| all_web_app_ids | All Web App IDs |
| linux_web_app_ids | Linux Web App IDs |
| windows_web_app_ids | Windows Web App IDs |
| all_linux_web_apps | All Linux web app details |
| all_windows_web_apps | All Windows web app details |
| linux_service_plans | Linux service plan details |
| windows_service_plans | Windows service plan details |

## Private Endpoint Configuration

The module creates private endpoints when `public_network_access_enabled = false` or
`create_private_endpoint = true` (default). Provide `private_endpoint_subnet_id` and
optionally `private_endpoint_name`, `private_service_connection_name`, and
`private_endpoint_subresource_names` (default `["sites"]`).

```hcl
module "web_apps" {
  source = "./terraform-webapp-module"
  
  linux_web_apps = {
    my_app = {
      # ... configuration
      public_network_access_enabled = false
      private_endpoint_subnet_id    = var.private_endpoint_subnet_id
    }
  }
}
```

## SKU Options

Common SKU options:
- **Free**: F1
- **Shared**: D1
- **Basic**: B1, B2, B3
- **Standard**: S1, S2, S3
- **Premium v2**: P1v2, P2v2, P3v2
- **Premium v3**: P1v3, P2v3, P3v3 (recommended)

## Application Stack Versions

### Linux
- **.NET**: 7.0, 8.0
- **Node.js**: 16-lts, 18-lts, 20-lts
- **Python**: 3.9, 3.10, 3.11, 3.12
- **PHP**: 8.1, 8.2, 8.3
- **Java**: 11, 17, 21
- **Ruby**: 2.7, 3.1

### Windows
- **.NET Framework**: v4.8
- **.NET Core**: v6.0, v7.0, v8.0
- **Node.js**: 16-lts, 18-lts, 20-lts
- **Java**: 11, 17, 21
- **PHP**: 8.1, 8.2

## Important Notes

1. **Unique Names**: Web App names must be globally unique across Azure
2. **Publish Method**: Choose "code" for source code deployment or "container" for Docker
3. **OS Selection**: Cannot change OS after creation - use correct variable (linux_web_apps vs windows_web_apps)
4. **Service Plans**: Each web app creates its own service plan - consider sharing plans for cost optimization
5. **Private Endpoints**: When public access is disabled, set `private_endpoint_subnet_id`
6. **Container Registry**: Use managed identity for ACR authentication when possible
7. **Always On**: Required for production workloads (prevents app from sleeping)

## Requirements

| Name | Version |
|------|---------|
| terraform | >= 1.0 |
| azurerm | >= 3.0 |

## License

MIT
