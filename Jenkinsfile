pipeline {
    agent none

    options {
        skipDefaultCheckout()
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
                        checkout scm
                    }
                }

                stage('Install Dependencies') {
                    steps {
                        sh 'npm ci'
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

	stage('Approval') {
            steps {
                input message: "Deploy Rainy Corner build #${env.BUILD_NUMBER} to production?",
                      ok: 'Deploy'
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
                            curl -fsS --retry 5 --retry-delay 3 \
                                --retry-all-errors --max-time 30 \
                                https://rainy-corner-75n.pages.dev/ \
                                -o deployed-index.html

                            cmp dist/index.html deployed-index.html
                            echo "Deployment verification passed."
                        '''
                    }
                }
            }
        }
    }
}
