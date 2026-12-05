pipeline {
    agent none

    options {
        skipDefaultCheckout()
        lock(
                resource: 'rainy-corner-production',
                reason: 'Rainy Corner production pipeline',
                timeoutForAllocateResource: 1,
                timeoutUnit: 'SECONDS'
        )
    }

    stages {
        stage('CI') {
            agent {
                label 'docker-lab'
            }

            tools {
                nodejs 'node-24'
            }

            stages {
                stage('Checkout') {
                    steps {
                        retry(3) {
                            checkout scm
                        }
                    }
                }

                stage('Install Dependencies') {
                    steps {
                        sh 'npm ci \
                              --fetch-retries=3 \
                              --fetch-retry-mintimeout=10000 \
                              --fetch-retry-maxtimeout=60000'
                    }
                }

                stage('Test') {
                    steps {
                        sh 'npm test'
                    }
                }

                stage('Build') {
                    steps {
                        sh 'npm run build'
                    }
                }

                stage('Archive & Stash') {
                    steps {
                        archiveArtifacts artifacts: 'dist/**', fingerprint: true
                        stash name: 'site-package', includes: 'dist/**'
                    }
                }
            }
        }

        stage('CD') {
            agent {
                label 'deploy-lab'
            }

            tools {
                nodejs 'node-24'
            }

            stages {
                stage('Unstash') {
                    steps {
                        deleteDir()
                        unstash 'site-package'
                    }
                }

                stage('Deploy') {
                    steps {
                        withCredentials([
                            string(
                                credentialsId: 'cloudflare-api-token',
                                variable: 'CLOUDFLARE_API_TOKEN'
                            ),
                            string(
                                credentialsId: 'cloudflare-account-id',
                                variable: 'CLOUDFLARE_ACCOUNT_ID'
                            )
                        ]) {
                            sh '''
                                npx --yes wrangler@4.170.0 pages deploy dist \
                                    --project-name=rainy-corner \
                                    --branch=main
                            '''
                        }
                    }
                }

                stage('Verify') {
                    steps {
                        sh '''
                            set -eu
                
                            for attempt in 1 2 3 4 5; do
                                echo "Verification attempt: $attempt/5"
                
                                if curl -fsS \
                                    --connect-timeout 10 \
                                    --max-time 30 \
                                    https://rainy-corner-75n.pages.dev/ \
                                    -o deployed-index.html \
                                    && cmp dist/index.html deployed-index.html
                                then
                                    echo "Deployment verification passed."
                                    exit 0
                                fi
                
                                if [ "$attempt" -lt 5 ]; then
                                    sleep 3
                                fi
                            done
                
                            echo "Deployment verification failed after 5 attempts."
                            exit 1
                        '''
                    }
                }
            }
        }
    }
}
